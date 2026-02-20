# Testing Guide - Backend Foundation

## Step-by-Step Setup & Testing

### Step 1: Create Virtual Environment
```bash
cd /Users/anitejbhadauria/Desktop/hackathon/InterviewEasy/backend
python3 -m venv venv
source venv/bin/activate
```

### Step 2: Install Dependencies
```bash
pip install -r requirements.txt
```

### Step 3: Set Up PostgreSQL Database

#### Option A: Using createdb command
```bash
createdb hiring_db
```

#### Option B: Using psql
```bash
psql postgres
CREATE DATABASE hiring_db;
\q
```

#### Verify database exists:
```bash
psql -l | grep hiring_db
```

### Step 4: Configure Environment
```bash
cp .env.example .env
nano .env  # or use your preferred editor
```

Edit `.env` with your values:
```env
DATABASE_URL=postgresql+asyncpg://YOUR_USERNAME@localhost:5432/hiring_db
ANTHROPIC_API_KEY=sk-ant-your-key-here  # Not needed yet for testing
DEBUG=true
UPLOAD_DIR=../uploads
AUTO_ADVANCE_ENABLED=true
MAX_RETRY_ATTEMPTS=3
```

**Finding your PostgreSQL username:**
```bash
whoami  # Usually your Mac username
```

### Step 5: Generate and Run Migrations
```bash
# Generate initial migration
alembic revision --autogenerate -m "Initial schema"

# Apply migration
alembic upgrade head
```

**Expected output:**
```
INFO  [alembic.runtime.migration] Running upgrade  -> xxxxx, Initial schema
```

### Step 6: Verify Database Tables
```bash
psql hiring_db -c "\dt"
```

**You should see 8 tables:**
- candidates
- candidate_profiles
- resumes
- interviews
- evaluations
- reports
- workflow_states
- agent_logs

### Step 7: Start the Server
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Expected output:**
```
INFO:     Uvicorn running on http://0.0.0.0:8000 (Press CTRL+C to quit)
INFO:     Started reloader process
INFO:     Started server process
INFO:     Waiting for application startup.
INFO:     Application startup complete.
```

---

## Testing the API

### Test 1: Health Check ✅
```bash
curl http://localhost:8000/health
```

**Expected:** `{"status":"healthy"}`

### Test 2: API Root ✅
```bash
curl http://localhost:8000/
```

**Expected:**
```json
{
  "message": "AI Hiring Ecosystem API",
  "version": "1.0.0",
  "docs": "/docs"
}
```

### Test 3: Swagger UI ✅
Open browser: http://localhost:8000/docs

You should see interactive API documentation with all 28 endpoints.

### Test 4: Create Sample Resume PDF

Create a simple test resume:
```bash
cd /Users/anitejbhadauria/Desktop/hackathon/InterviewEasy

cat > test_resume.txt << 'EOF'
JOHN DOE
Email: john.doe@example.com | Phone: (555) 123-4567

SUMMARY
Experienced software engineer with 5 years of full-stack development experience.

SKILLS
- Python, JavaScript, React, Node.js
- PostgreSQL, MongoDB
- AWS, Docker, Kubernetes

EXPERIENCE
Senior Software Engineer | Tech Corp | 2020-Present
- Led development of microservices architecture
- Implemented CI/CD pipelines
- Mentored junior developers

Software Engineer | StartupXYZ | 2018-2020
- Built full-stack web applications
- Worked with React and Node.js

EDUCATION
Bachelor of Science in Computer Science
University of Technology | 2014-2018
EOF
```

Convert to PDF (if you have tools installed):
```bash
# Using enscript + ps2pdf (if available)
enscript -p test_resume.ps test_resume.txt 2>/dev/null && ps2pdf test_resume.ps test_resume.pdf

# Or just use the text file for now - we'll handle PDF conversion in testing
```

### Test 5: Create Candidate (Without Resume First)

Let's verify the API works with a simple test:

```bash
# This will fail because we require a resume, but let's see the error
curl -X POST "http://localhost:8000/api/v1/candidates" \
  -F "email=test@example.com" \
  -F "full_name=Test User"
```

**Expected:** Error about missing resume file (which confirms validation works!)

### Test 6: List Candidates (Empty)
```bash
curl http://localhost:8000/api/v1/candidates
```

**Expected:**
```json
{
  "candidates": [],
  "total": 0
}
```

### Test 7: Dashboard Stats (Empty)
```bash
curl http://localhost:8000/api/v1/workflow/dashboard/stats
```

**Expected:**
```json
{
  "total_candidates": 0,
  "active_workflows": 0,
  "completed_today": 0,
  "stage_distribution": {}
}
```

---

## Manual Testing with Swagger UI

1. **Open Swagger:** http://localhost:8000/docs

2. **Test POST /api/v1/candidates:**
   - Click "Try it out"
   - Fill in:
     - email: `john.doe@example.com`
     - full_name: `John Doe`
     - phone: `+1-555-0123`
     - resume: Upload a PDF file
   - Click "Execute"
   - **Expected Response:** 201 Created with candidate object

3. **Test GET /api/v1/candidates:**
   - Click "Try it out" → "Execute"
   - **Expected:** List with your created candidate

4. **Test GET /api/v1/candidates/{id}:**
   - Copy the UUID from previous response
   - Paste into `candidate_id` field
   - Click "Execute"
   - **Expected:** Full candidate details

5. **Test GET /api/v1/workflow/{candidate_id}:**
   - Use same candidate UUID
   - Click "Execute"
   - **Expected:** Workflow state with `current_stage: "NEW"`

---

## Database Verification

### Check Created Records
```bash
# Check candidates table
psql hiring_db -c "SELECT id, email, full_name, created_at FROM candidates;"

# Check workflow states
psql hiring_db -c "SELECT candidate_id, current_stage, retry_count FROM workflow_states;"

# Check resumes
psql hiring_db -c "SELECT candidate_id, file_name, mime_type FROM resumes;"
```

### Check Upload Directory
```bash
ls -la /Users/anitejbhadauria/Desktop/hackathon/InterviewEasy/uploads/
```

You should see a folder with the candidate UUID containing the uploaded resume.

---

## Common Issues & Solutions

### Issue 1: Database Connection Error
**Error:** `could not connect to server: Connection refused`

**Solution:**
```bash
# Check if PostgreSQL is running
brew services list | grep postgresql

# Start PostgreSQL
brew services start postgresql
```

### Issue 2: Alembic Migration Error
**Error:** `Can't locate revision identified by 'xxxxx'`

**Solution:**
```bash
# Reset migrations
rm -rf alembic/versions/*.py
alembic revision --autogenerate -m "Initial schema"
alembic upgrade head
```

### Issue 3: Import Errors
**Error:** `ModuleNotFoundError: No module named 'app'`

**Solution:**
```bash
# Make sure you're in the backend directory
cd /Users/anitejbhadauria/Desktop/hackathon/InterviewEasy/backend

# And running from there
uvicorn app.main:app --reload
```

### Issue 4: File Upload Error
**Error:** `Failed to save file`

**Solution:**
```bash
# Ensure uploads directory exists
mkdir -p /Users/anitejbhadauria/Desktop/hackathon/InterviewEasy/uploads
```

---

## Success Checklist

After testing, you should have:
- ✅ Database created with 8 tables
- ✅ Server running on http://localhost:8000
- ✅ Swagger UI accessible
- ✅ Health check endpoint working
- ✅ Can create a candidate with resume upload
- ✅ Can retrieve candidate list
- ✅ Can view workflow state
- ✅ Dashboard stats working
- ✅ Resume file saved in uploads directory

---

## Next Steps After Testing

Once everything above works:
1. ✅ Verify all API endpoints respond correctly
2. ✅ Test with multiple candidates
3. ✅ Test file uploads with different PDF files
4. ✅ Verify database relationships work
5. → Ready to build Orchestrator!
6. → Ready to build AI Agents!
7. → Ready to build Frontend!

---

## Quick Test Script

Save this as `test_api.sh` for quick testing:

```bash
#!/bin/bash

echo "Testing AI Hiring Ecosystem API..."

# Test 1: Health Check
echo -e "\n1. Health Check:"
curl -s http://localhost:8000/health | python3 -m json.tool

# Test 2: Root
echo -e "\n2. API Root:"
curl -s http://localhost:8000/ | python3 -m json.tool

# Test 3: List Candidates
echo -e "\n3. List Candidates:"
curl -s http://localhost:8000/api/v1/candidates | python3 -m json.tool

# Test 4: Dashboard Stats
echo -e "\n4. Dashboard Stats:"
curl -s http://localhost:8000/api/v1/workflow/dashboard/stats | python3 -m json.tool

echo -e "\n✅ All basic tests complete!"
```

Run it:
```bash
chmod +x test_api.sh
./test_api.sh
```
