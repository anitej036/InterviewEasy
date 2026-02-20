# InterviewEasy

End-to-end AI-powered hiring platform. Built as a hackathon project.

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL running locally

### Backend

    cd backend
    python -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
    cp .env.example .env
    # Edit .env: set DATABASE_URL to your PostgreSQL connection string
    createdb intervieweasy
    cd ..
    ./start-backend.sh

API docs: http://localhost:8000/docs

### Frontend (separate terminal)

    cd frontend
    npm install
    cd ..
    ./start-frontend.sh

App: http://localhost:5173

## Demo Accounts

| Role      | Name             | Email                    | Password |
|-----------|------------------|--------------------------|----------|
| HR        | Alex HR          | hr@company.com           | password |
| Employee  | Sam Employee     | employee@company.com     | password |
| Employee  | Jamie Employee   | employee2@company.com    | password |
| Candidate | Jordan Candidate | candidate@company.com    | password |

## Demo Flow

1. **Candidate** logs in → browses open jobs → applies with PDF resume
2. **HR** logs in → creates a JD with evaluation criteria → sees application → moves to SCREENING → schedules interview → assigns employee via availability filter
3. **Employee** logs in → sees notification badge → opens request → sees full package (JD, criteria, HR notes) → accepts
4. Interview appears in Employee's calendar with Google Calendar link
5. **HR** marks interview as Completed
6. **Employee** submits scored feedback per JD criteria (HIRE/MAYBE/REJECT)
7. **HR** reviews feedback → updates application to OFFERED
8. **Candidate** sees OFFERED status with progress timeline

## Architecture

- **Backend:** FastAPI + PostgreSQL + SQLAlchemy 2.0 (async) + Alembic + JWT auth
- **Frontend:** React 18 + Vite + TailwindCSS + React Router v6 + Axios
- **7 database tables:** Users, JobDescriptions, Applications, Interviews, AssignmentRequests, Feedback, Notifications
- **3 roles:** HR, Employee, Candidate with role-based access on all API endpoints and frontend routes
