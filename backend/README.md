# AI Hiring Ecosystem - Backend

## Setup Instructions

### 1. Install Dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env with your actual values:
# - DATABASE_URL: PostgreSQL connection string
# - ANTHROPIC_API_KEY: Your Claude API key
```

### 3. Set Up PostgreSQL Database

```bash
# Create database
createdb hiring_db

# Or using psql:
psql -U postgres
CREATE DATABASE hiring_db;
\q
```

### 4. Run Database Migrations

```bash
# Generate initial migration (already created in alembic/versions/)
# alembic revision --autogenerate -m "Initial migration"

# Apply migrations
alembic upgrade head
```

### 5. Run the Server

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## API Documentation

Once running, visit:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Project Structure

```
backend/
├── app/
│   ├── main.py              # FastAPI entry point
│   ├── config.py            # Settings
│   ├── database.py          # DB connection
│   ├── models/              # SQLAlchemy models
│   ├── schemas/             # Pydantic schemas
│   ├── api/v1/              # API routes
│   ├── orchestrator/        # Workflow engine
│   ├── agents/              # AI agents
│   ├── services/            # Business logic
│   └── utils/               # Utilities
├── alembic/                 # Database migrations
└── requirements.txt         # Python dependencies
```
