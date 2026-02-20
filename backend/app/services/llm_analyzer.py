import json
import anthropic
from app.config import get_settings


settings = get_settings()
client = anthropic.Anthropic(api_key=settings.anthropic_api_key)


ANALYSIS_SYSTEM_PROMPT = """You are an AI interview analyst. You receive:
1. A Job Description with evaluation criteria
2. The candidate's resume text
3. The interview transcript so far

Analyze and return a JSON object with these exact keys:

{
  "criteria_tracker": [
    {"criteria_name": "...", "status": "covered"|"uncovered", "evidence": "...", "score": 0-10}
  ],
  "strengths": [
    {"insight": "...", "source": "resume"|"interview", "detail": "..."}
  ],
  "weaknesses": [
    {"insight": "...", "source": "resume"|"interview", "detail": "..."}
  ],
  "answer_evaluations": [
    {"question": "...", "answer_summary": "...", "accuracy": "strong"|"adequate"|"weak", "reasoning": "..."}
  ]
}

Rules:
- criteria_tracker MUST include ALL criteria from the JD, marking uncovered ones with empty evidence and score 0
- For answer_evaluations: extract ALL questions asked during the interview and evaluate the candidate's responses. If speaker labels are "Unknown", infer who is asking vs answering from context (questions are typically shorter, answers are longer). Include every question you can reasonably identify.
- Strengths/weaknesses should combine resume insights and interview performance
- Be concise. Evidence and detail fields should be 1-2 sentences max.
- Return ONLY valid JSON, no markdown or explanation."""


REVIEW_SYSTEM_PROMPT = """You are an AI interview reviewer. You receive:
1. A Job Description with evaluation criteria (including max_score per criterion)
2. The candidate's resume text
3. The full interview transcript

Generate a final structured review. Return a JSON object:

{
  "scores": [
    {"criteria_name": "...", "score": <integer within max_score>, "comment": "1-2 sentence justification"}
  ],
  "recommendation": "HIRE"|"MAYBE"|"REJECT",
  "summary": "2-3 sentence overall assessment"
}

Rules:
- scores MUST include exactly one entry per evaluation criterion from the JD
- score must be between 0 and the criterion's max_score
- recommendation must be exactly one of: HIRE, MAYBE, REJECT
- Return ONLY valid JSON, no markdown or explanation."""


def build_context_message(jd_data: dict, resume_text: str, transcript: str) -> str:
    criteria_str = "\n".join(
        f"- {c['name']} (max score: {c.get('max_score', 10)}): {c.get('description', '')}"
        for c in jd_data.get("evaluation_criteria", [])
    )
    return f"""## Job Description
**Title:** {jd_data['title']}
**Description:** {jd_data['description']}
**Requirements:** {jd_data['requirements']}
**Skills:** {', '.join(jd_data.get('skills_required', []))}

## Evaluation Criteria
{criteria_str}

## Candidate Resume
{resume_text or '(No resume text available)'}

## Interview Transcript
{transcript or '(No transcript yet)'}"""


def parse_llm_json(text: str) -> dict:
    """Parse JSON from LLM response, stripping markdown code fences if present."""
    text = text.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        lines = lines[1:]  # skip ```json line
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines)
    return json.loads(text)


def run_analysis(jd_data: dict, resume_text: str, transcript: str) -> dict:
    message = client.messages.create(
        model=settings.llm_analysis_model,
        max_tokens=4096,
        system=ANALYSIS_SYSTEM_PROMPT,
        messages=[{"role": "user", "content": build_context_message(jd_data, resume_text, transcript)}],
    )
    try:
        return parse_llm_json(message.content[0].text)
    except (json.JSONDecodeError, IndexError, KeyError):
        return {
            "criteria_tracker": [],
            "strengths": [],
            "weaknesses": [],
            "answer_evaluations": [],
        }


QUESTIONS_SYSTEM_PROMPT = """You are an expert technical interviewer. Given a Job Description and candidate resume, generate interview questions for each required skill at three difficulty levels.

Return a JSON object with exactly this structure:
{
  "skills": [
    {
      "skill": "...",
      "basic": ["question1", "question2"],
      "medium": ["question1", "question2"],
      "hard": ["question1", "question2"]
    }
  ]
}

Rules:
- Include every required skill as a separate entry
- Generate 2-3 questions per difficulty level per skill
- Basic: foundational concepts and definitions
- Medium: applied problem-solving and practical scenarios
- Hard: system design, edge cases, deep internals, or trade-off analysis
- Tailor questions to the candidate's resume where relevant
- Return ONLY valid JSON, no markdown or explanation."""


def run_generate_questions(jd_data: dict, resume_text: str) -> dict:
    skills_str = ", ".join(jd_data.get("skills_required", []))
    context = f"""## Role: {jd_data['title']}
## Required Skills: {skills_str}
## Job Description: {jd_data['description']}
## Candidate Resume:
{resume_text or '(No resume available)'}"""

    message = client.messages.create(
        model=settings.llm_analysis_model,
        max_tokens=4096,
        system=QUESTIONS_SYSTEM_PROMPT,
        messages=[{"role": "user", "content": context}],
    )
    try:
        return parse_llm_json(message.content[0].text)
    except (json.JSONDecodeError, IndexError, KeyError):
        return {"skills": []}


def run_regenerate_skill_questions(jd_data: dict, resume_text: str, skill: str) -> dict:
    context = f"""## Role: {jd_data['title']}
## Skill to generate questions for: {skill}
## Job Description: {jd_data['description']}
## Candidate Resume:
{resume_text or '(No resume available)'}"""

    system = """Generate fresh interview questions for a single skill at three difficulty levels.
Return JSON with exactly this structure:
{
  "basic": ["question1", "question2", "question3"],
  "medium": ["question1", "question2", "question3"],
  "hard": ["question1", "question2", "question3"]
}
Rules:
- 2-3 questions per level
- Basic: foundational concepts; Medium: practical scenarios; Hard: system design / deep internals
- Return ONLY valid JSON, no markdown."""

    message = client.messages.create(
        model=settings.llm_analysis_model,
        max_tokens=1024,
        system=system,
        messages=[{"role": "user", "content": context}],
    )
    try:
        return parse_llm_json(message.content[0].text)
    except (json.JSONDecodeError, IndexError, KeyError):
        return {"basic": [], "medium": [], "hard": []}


def run_regenerate_single_question(jd_data: dict, resume_text: str, skill: str, difficulty: str, current_question: str) -> str:
    context = f"""## Role: {jd_data['title']}
## Skill: {skill}
## Difficulty: {difficulty}
## Current question (generate a DIFFERENT one): {current_question}
## Candidate Resume:
{resume_text or '(No resume available)'}"""

    system = f"""Generate one alternative {difficulty}-level interview question for the skill mentioned.
It must be clearly different from the current question provided.
Return ONLY the question text as a plain string — no JSON, no markdown, no explanation."""

    message = client.messages.create(
        model=settings.llm_analysis_model,
        max_tokens=256,
        system=system,
        messages=[{"role": "user", "content": context}],
    )
    return message.content[0].text.strip()


def run_final_review(jd_data: dict, resume_text: str, transcript: str) -> dict:
    message = client.messages.create(
        model=settings.llm_review_model,
        max_tokens=4096,
        system=REVIEW_SYSTEM_PROMPT,
        messages=[{"role": "user", "content": build_context_message(jd_data, resume_text, transcript)}],
    )
    try:
        return parse_llm_json(message.content[0].text)
    except (json.JSONDecodeError, IndexError, KeyError):
        return {"scores": [], "recommendation": "MAYBE", "summary": "Analysis could not be completed."}
