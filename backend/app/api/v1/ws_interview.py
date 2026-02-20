import asyncio
import json
from datetime import datetime

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from jose import jwt, JWTError

from app.config import get_settings
from app.database import AsyncSessionLocal
from app.models.user import User, UserRole
from app.models.interview import Interview
from app.models.jd import JobDescription
from app.models.application import Application
from app.models.transcript import InterviewTranscript
from app.models.analysis import InterviewAnalysis
from app.utils.pdf_extractor import extract_text_from_pdf
from app.services.llm_analyzer import run_analysis, run_final_review, run_generate_questions, run_regenerate_skill_questions, run_regenerate_single_question

router = APIRouter()
settings = get_settings()

DEBOUNCE_SECONDS = 30


async def authenticate_ws(token: str):
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
        user_id = payload.get("sub")
        if not user_id:
            return None
        async with AsyncSessionLocal() as db:
            result = await db.execute(select(User).where(User.id == user_id))
            return result.scalar_one_or_none()
    except (JWTError, Exception):
        return None


async def load_interview_context(interview_id: str, user_id):
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Interview).where(Interview.id == interview_id))
        interview = result.scalar_one_or_none()
        if not interview or interview.interviewer_id != user_id:
            return None

        jd_result = await db.execute(select(JobDescription).where(JobDescription.id == interview.jd_id))
        jd = jd_result.scalar_one()

        app_result = await db.execute(select(Application).where(Application.id == interview.application_id))
        application = app_result.scalar_one()

        resume_text = ""
        if application.resume_file_path:
            resume_text = extract_text_from_pdf(application.resume_file_path)

        jd_data = {
            "title": jd.title,
            "description": jd.description,
            "requirements": jd.requirements,
            "skills_required": jd.skills_required or [],
            "evaluation_criteria": jd.evaluation_criteria or [],
        }

        return interview, jd_data, resume_text


async def get_or_create_transcript(db, interview_id):
    result = await db.execute(
        select(InterviewTranscript).where(InterviewTranscript.interview_id == interview_id)
    )
    transcript = result.scalar_one_or_none()
    if not transcript:
        transcript = InterviewTranscript(interview_id=interview_id, chunks=[], full_text="")
        db.add(transcript)
        await db.commit()
        await db.refresh(transcript)
    return transcript


async def get_or_create_analysis(db, interview_id):
    result = await db.execute(
        select(InterviewAnalysis).where(InterviewAnalysis.interview_id == interview_id)
    )
    analysis = result.scalar_one_or_none()
    if not analysis:
        analysis = InterviewAnalysis(interview_id=interview_id)
        db.add(analysis)
        await db.commit()
        await db.refresh(analysis)
    return analysis


@router.websocket("/ws/interview/{interview_id}")
async def interview_ws(websocket: WebSocket, interview_id: str):
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=4001, reason="Missing token")
        return

    user = await authenticate_ws(token)
    if not user or user.role != UserRole.EMPLOYEE:
        await websocket.close(code=4003, reason="Unauthorized")
        return

    context = await load_interview_context(interview_id, user.id)
    if not context:
        await websocket.close(code=4004, reason="Interview not found or not assigned to you")
        return

    interview, jd_data, resume_text = context

    await websocket.accept()

    await websocket.send_json({
        "type": "connected",
        "data": {
            "interview_id": str(interview.id),
            "jd_title": jd_data["title"],
            "criteria": [c["name"] for c in jd_data.get("evaluation_criteria", [])],
            "skills_required": jd_data.get("skills_required", []),
        },
    })

    # Generate suggested questions based on JD skills and resume
    try:
        loop = asyncio.get_event_loop()
        questions = await loop.run_in_executor(
            None, run_generate_questions, jd_data, resume_text
        )
        await websocket.send_json({"type": "questions", "data": questions})
    except Exception as e:
        print(f"[WS] Question generation failed: {e}")

    # Run initial analysis on connect with resume + JD (no transcript yet)
    try:
        loop = asyncio.get_event_loop()
        initial_analysis = await loop.run_in_executor(
            None, run_analysis, jd_data, resume_text, "(Interview has not started yet)"
        )

        async with AsyncSessionLocal() as db:
            analysis = await get_or_create_analysis(db, interview_id)
            analysis.criteria_tracker = initial_analysis.get("criteria_tracker", [])
            analysis.candidate_strengths = initial_analysis.get("strengths", [])
            analysis.candidate_weaknesses = initial_analysis.get("weaknesses", [])
            analysis.answer_evaluations = initial_analysis.get("answer_evaluations", [])
            await db.commit()

        await websocket.send_json({
            "type": "analysis_update",
            "data": initial_analysis,
        })
    except Exception as e:
        print(f"[WS] Initial analysis failed: {e}")
        # Keep connection open even if initial analysis fails

    pending_chunks = []
    last_analysis_time = 0

    try:
        while True:
            raw = await websocket.receive_text()
            msg = json.loads(raw)

            if msg["type"] == "transcript_chunk":
                pending_chunks.append({
                    "speaker": msg["speaker"],
                    "text": msg["text"],
                    "timestamp": msg.get("timestamp", ""),
                })

                now = asyncio.get_event_loop().time()
                if now - last_analysis_time >= DEBOUNCE_SECONDS:
                    last_analysis_time = now

                    async with AsyncSessionLocal() as db:
                        transcript = await get_or_create_transcript(db, interview_id)
                        transcript.chunks = transcript.chunks + pending_chunks
                        transcript.full_text = transcript.full_text + "\n".join(
                            f"{c['speaker']}: {c['text']}" for c in pending_chunks
                        ) + "\n"
                        full_text = transcript.full_text
                        await db.commit()

                    pending_chunks.clear()

                    loop = asyncio.get_event_loop()
                    analysis_result = await loop.run_in_executor(
                        None, run_analysis, jd_data, resume_text, full_text
                    )

                    async with AsyncSessionLocal() as db:
                        analysis = await get_or_create_analysis(db, interview_id)
                        analysis.criteria_tracker = analysis_result.get("criteria_tracker", [])
                        analysis.candidate_strengths = analysis_result.get("strengths", [])
                        analysis.candidate_weaknesses = analysis_result.get("weaknesses", [])
                        analysis.answer_evaluations = analysis_result.get("answer_evaluations", [])
                        await db.commit()

                    await websocket.send_json({
                        "type": "analysis_update",
                        "data": analysis_result,
                    })

            elif msg["type"] == "regenerate_skill":
                skill = msg.get("skill", "")
                if skill:
                    loop = asyncio.get_event_loop()
                    updated = await loop.run_in_executor(
                        None, run_regenerate_skill_questions, jd_data, resume_text, skill
                    )
                    await websocket.send_json({
                        "type": "skill_questions_updated",
                        "skill": skill,
                        "data": updated,
                    })

            elif msg["type"] == "regenerate_question":
                skill = msg.get("skill", "")
                difficulty = msg.get("difficulty", "")
                index = msg.get("index", 0)
                current_question = msg.get("current_question", "")
                if skill and difficulty:
                    loop = asyncio.get_event_loop()
                    new_question = await loop.run_in_executor(
                        None, run_regenerate_single_question, jd_data, resume_text, skill, difficulty, current_question
                    )
                    await websocket.send_json({
                        "type": "question_updated",
                        "skill": skill,
                        "difficulty": difficulty,
                        "index": index,
                        "question": new_question,
                    })

            elif msg["type"] == "end_interview":
                try:
                    if pending_chunks:
                        async with AsyncSessionLocal() as db:
                            transcript = await get_or_create_transcript(db, interview_id)
                            transcript.chunks = transcript.chunks + pending_chunks
                            transcript.full_text = transcript.full_text + "\n".join(
                                f"{c['speaker']}: {c['text']}" for c in pending_chunks
                            ) + "\n"
                            full_text = transcript.full_text
                            await db.commit()
                        pending_chunks.clear()
                    else:
                        async with AsyncSessionLocal() as db:
                            transcript = await get_or_create_transcript(db, interview_id)
                            full_text = transcript.full_text

                    loop = asyncio.get_event_loop()
                    review = await loop.run_in_executor(
                        None, run_final_review, jd_data, resume_text, full_text
                    )

                    async with AsyncSessionLocal() as db:
                        analysis = await get_or_create_analysis(db, interview_id)
                        analysis.overall_review = review
                        await db.commit()

                    await websocket.send_json({"type": "final_review", "data": review})
                except Exception as e:
                    print(f"[WS] Final review failed: {e}")
                    await websocket.send_json({
                        "type": "final_review",
                        "data": {"scores": [], "recommendation": "MAYBE", "summary": f"Review generation failed: {e}"}
                    })
                await websocket.close()
                break

    except WebSocketDisconnect:
        if pending_chunks:
            async with AsyncSessionLocal() as db:
                transcript = await get_or_create_transcript(db, interview_id)
                transcript.chunks = transcript.chunks + pending_chunks
                transcript.full_text = transcript.full_text + "\n".join(
                    f"{c['speaker']}: {c['text']}" for c in pending_chunks
                ) + "\n"
                await db.commit()
    except Exception:
        await websocket.close(code=1011, reason="Internal error")
