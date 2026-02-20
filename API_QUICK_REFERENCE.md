# API Quick Reference

## Base URL
```
http://localhost:8000
```

## Available Endpoints

### 🏠 Root & Health
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | API info |
| GET | `/health` | Health check |
| GET | `/docs` | Swagger UI |
| GET | `/redoc` | ReDoc documentation |

### 👥 Candidates
| Method | Endpoint | Description | Request Body |
|--------|----------|-------------|--------------|
| POST | `/api/v1/candidates` | Create candidate + upload resume | `multipart/form-data` (email, full_name, phone, resume file) |
| GET | `/api/v1/candidates` | List all candidates | Query: `skip`, `limit` |
| GET | `/api/v1/candidates/{id}` | Get candidate by ID | - |
| DELETE | `/api/v1/candidates/{id}` | Delete candidate | - |

### 📄 Resumes
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/resumes/{candidate_id}` | Get parsed resume data |

### 📅 Interviews
| Method | Endpoint | Description | Request Body |
|--------|----------|-------------|--------------|
| POST | `/api/v1/interviews` | Create interview | `{ candidate_id, scheduled_at?, duration_minutes? }` |
| GET | `/api/v1/interviews/{candidate_id}` | Get all interviews for candidate | - |
| PUT | `/api/v1/interviews/{id}` | Update interview | `{ status?, hr_notes?, scheduled_at?, duration_minutes? }` |

### 📊 Evaluations
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/evaluations/{candidate_id}` | Get candidate evaluation |

### 📋 Reports
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/reports/{candidate_id}` | Get final hiring report |

### 🔄 Workflow
| Method | Endpoint | Description | Request Body |
|--------|----------|-------------|--------------|
| GET | `/api/v1/workflow/{candidate_id}` | Get workflow state | - |
| POST | `/api/v1/workflow/{candidate_id}/advance` | Manually advance workflow | `{ force?: bool }` |
| GET | `/api/v1/workflow/dashboard/stats` | Get dashboard statistics | - |

## Workflow Stages

```
NEW
  ↓
RESUME_PARSED (Auto-advance)
  ↓
INTERVIEW_SCHEDULED (Manual: HR schedules)
  ↓
INTERVIEW_COMPLETED (Manual: HR marks complete)
  ↓
EVALUATION_DONE (Auto-advance)
  ↓
REPORT_GENERATED (Final stage)

FAILED (Error state)
```

## Response Schemas

### CandidateResponse
```json
{
  "id": "uuid",
  "email": "string",
  "full_name": "string",
  "phone": "string?",
  "created_at": "datetime",
  "updated_at": "datetime",
  "profile": {
    "skills": ["string"],
    "experience_years": 5.5,
    "education": [],
    "work_history": [],
    "summary": "string"
  }
}
```

### InterviewResponse
```json
{
  "id": "uuid",
  "candidate_id": "uuid",
  "scheduled_at": "datetime?",
  "duration_minutes": 60,
  "status": "scheduled|completed|cancelled",
  "hr_notes": "string?",
  "created_at": "datetime",
  "updated_at": "datetime"
}
```

### EvaluationResponse
```json
{
  "id": "uuid",
  "candidate_id": "uuid",
  "interview_id": "uuid?",
  "technical_score": 85,
  "communication_score": 90,
  "experience_match_score": 75,
  "overall_score": 83,
  "strengths": ["string"],
  "weaknesses": ["string"],
  "recommendation": "hire|reject|maybe",
  "created_at": "datetime"
}
```

### DashboardStats
```json
{
  "total_candidates": 150,
  "active_workflows": 23,
  "completed_today": 5,
  "stage_distribution": {
    "NEW": 3,
    "RESUME_PARSED": 5,
    "INTERVIEW_SCHEDULED": 8,
    "INTERVIEW_COMPLETED": 4,
    "EVALUATION_DONE": 2,
    "REPORT_GENERATED": 120,
    "FAILED": 8
  }
}
```

## cURL Examples

### 1. Create Candidate with Resume
```bash
curl -X POST "http://localhost:8000/api/v1/candidates" \
  -F "email=jane.smith@example.com" \
  -F "full_name=Jane Smith" \
  -F "phone=+1-555-0123" \
  -F "resume=@resume.pdf"
```

### 2. List Candidates
```bash
curl "http://localhost:8000/api/v1/candidates?skip=0&limit=10"
```

### 3. Get Candidate Details
```bash
curl "http://localhost:8000/api/v1/candidates/{candidate_id}"
```

### 4. Mark Interview as Completed
```bash
curl -X PUT "http://localhost:8000/api/v1/interviews/{interview_id}" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "completed",
    "hr_notes": "Excellent candidate. Strong problem-solving skills and great culture fit."
  }'
```

### 5. Get Dashboard Stats
```bash
curl "http://localhost:8000/api/v1/workflow/dashboard/stats"
```

### 6. Get Workflow State
```bash
curl "http://localhost:8000/api/v1/workflow/{candidate_id}"
```

## Database Tables

1. **candidates** - Core candidate info
2. **candidate_profiles** - Parsed resume data
3. **resumes** - File metadata
4. **interviews** - Interview records
5. **evaluations** - AI evaluations
6. **reports** - Final reports
7. **workflow_states** - State machine tracking
8. **agent_logs** - Agent execution logs
