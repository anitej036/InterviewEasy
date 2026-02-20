# Hiring Platform — Design Document
**Date:** 2026-02-18
**Status:** Approved
**Type:** Hackathon project — clean break from prototype codebase

---

## 1. Overview

An end-to-end hiring platform with three distinct user roles: HR, Employee (Interviewer), and Candidate. Job Descriptions are the central organizing object — candidates apply to them, employees are matched to them as interviewers, and evaluation criteria are defined per JD.

**Stack:** FastAPI + PostgreSQL (backend) · React + Vite + TailwindCSS (frontend)
**Auth:** JWT, 3 hardcoded seed users (no signup)
**Calendar:** Google Calendar link generation (no OAuth)
**Notifications:** In-app only

---

## 2. User Roles & Auth

### Seed Users (hardcoded, no signup)

| Role | Email | Password |
|---|---|---|
| HR | `hr@company.com` | `password` |
| Employee | `employee@company.com` | `password` |
| Candidate | `candidate@company.com` | `password` |

### Privileges

**HR**
- Full read/write on JDs, applications, interviews
- View all candidates, applications, and feedback
- Filter employees by availability and send interview assignment requests
- Update application status (pipeline management)
- Cannot submit interview feedback

**Employee**
- View own assignment requests and assigned interviews only
- See full interview package (candidate + JD + eval criteria + HR notes) for assigned interviews only
- Accept or decline assignment requests
- Submit feedback for own completed interviews only

**Candidate**
- Browse open JDs
- Apply to JDs (upload resume)
- View own application status only

### Auth Mechanics
- `POST /auth/login` returns a JWT + user object
- Token stored in `localStorage`, sent as `Authorization: Bearer <token>`
- Role-based route guards on frontend; role-checking middleware on backend
- On token expiry, redirect to `/login`

---

## 3. Data Model

All primary keys are UUIDs. PostgreSQL with JSONB for flexible fields.

### User
```
id              UUID PK
email           String, unique
password_hash   String
name            String
role            ENUM(HR, EMPLOYEE, CANDIDATE)
created_at      DateTime
```

### JobDescription (JD)
```
id                    UUID PK
title                 String
description           Text
requirements          Text
skills_required       JSONB  -- array of strings: ["Python", "React", ...]
status                ENUM(OPEN, CLOSED)
created_by_id         UUID FK → User(HR)
evaluation_criteria   JSONB  -- [{name, description, max_score}, ...]
created_at            DateTime
updated_at            DateTime
```

### Application
```
id                UUID PK
candidate_id      UUID FK → User(CANDIDATE), CASCADE
jd_id             UUID FK → JobDescription, CASCADE
resume_file_path  String
status            ENUM(APPLIED, SCREENING, INTERVIEW_SCHEDULED, INTERVIEWED, OFFERED, REJECTED)
created_at        DateTime
updated_at        DateTime
```

### Interview
```
id                    UUID PK
application_id        UUID FK → Application, CASCADE
jd_id                 UUID FK → JobDescription
candidate_id          UUID FK → User(CANDIDATE)
interviewer_id        UUID FK → User(EMPLOYEE), nullable (set on assignment accept)
scheduled_at          DateTime, nullable
duration_minutes      Integer
status                ENUM(PENDING_ASSIGNMENT, SCHEDULED, COMPLETED, CANCELLED)
hr_notes              Text, nullable
google_calendar_link  String, nullable (generated on scheduling)
created_at            DateTime
updated_at            DateTime
```

### InterviewAssignmentRequest
```
id              UUID PK
interview_id    UUID FK → Interview, CASCADE
employee_id     UUID FK → User(EMPLOYEE)
status          ENUM(PENDING, ACCEPTED, DECLINED)
requested_at    DateTime
responded_at    DateTime, nullable
```

### Feedback
```
id                      UUID PK
interview_id            UUID FK → Interview, CASCADE
interviewer_id          UUID FK → User(EMPLOYEE)
scores                  JSONB  -- [{criteria_name, score, comment}, ...]
overall_recommendation  ENUM(HIRE, REJECT, MAYBE)
submitted_at            DateTime
```

### Notification
```
id            UUID PK
user_id       UUID FK → User, CASCADE
type          String  -- e.g. "ASSIGNMENT_REQUEST", "INTERVIEW_SCHEDULED", "REQUEST_DECLINED"
title         String
body          Text
is_read       Boolean, default false
reference_id  UUID, nullable  -- deep-link to relevant entity
created_at    DateTime
```

### Relationships Summary
- JD → many Applications
- Application → one Interview
- Interview → many AssignmentRequests (only one accepted; rest auto-declined on accept)
- Interview → one Feedback
- User → many Notifications

---

## 4. Core User Flows

### Flow 1 — Candidate Applies to a JD
1. Candidate logs in → browses open JDs
2. Opens a JD → views title, description, requirements, skills
3. Clicks "Apply" → uploads resume PDF
4. Application created with status `APPLIED`
5. Candidate dashboard shows application with live status

### Flow 2 — HR Schedules an Interview
1. HR views applications under a JD → selects a candidate
2. Moves application status to `SCREENING`
3. Clicks "Schedule Interview" → picks date/time/duration, adds HR notes
4. Interview created with status `PENDING_ASSIGNMENT`
5. Application status auto-updates to `INTERVIEW_SCHEDULED`

### Flow 3 — HR Assigns an Interviewer
1. HR opens the interview → clicks "Assign Interviewer"
2. Selects the interview time window → system shows employees with no conflicting `SCHEDULED` interviews
3. HR selects one or more available employees → sends `InterviewAssignmentRequest` to each
4. Each selected employee receives an in-app `Notification` of type `ASSIGNMENT_REQUEST`

### Flow 4 — Employee Responds to Assignment
1. Employee logs in → sees notification badge with count
2. Opens request → sees full package:
   - Candidate name + resume link
   - JD title, description, skills required
   - Evaluation criteria (what they'll be scoring)
   - Scheduled time + duration
   - HR notes
3. Clicks **Accept** or **Decline**
4. On **Accept:**
   - `Interview.interviewer_id` set to this employee
   - `Interview.status` → `SCHEDULED`
   - All other `PENDING` requests for this interview auto-declined
   - Google Calendar link generated and stored
   - Candidate receives `INTERVIEW_SCHEDULED` notification
   - Employee sees interview in "My Interviews" with Calendar link
5. On **Decline:**
   - Request marked `DECLINED`
   - HR receives notification that employee declined
   - Other pending requests remain open

### Flow 5 — Interview Feedback
1. After interview time passes (or HR marks it manually), `Interview.status` → `COMPLETED`
2. Employee sees "Submit Feedback" button on their completed interview
3. Feedback form renders one row per evaluation criterion from the JD:
   - Criterion name + description
   - Score input (0 to max_score)
   - Comment text field
4. Employee selects overall recommendation (HIRE / REJECT / MAYBE) and submits
5. `Feedback` record created, `Application.status` → `INTERVIEWED`

### Flow 6 — HR Reviews Outcome
1. HR dashboard shows all interviews with feedback status
2. HR opens interview → sees scores per criterion, comments, overall recommendation
3. HR updates Application status to `OFFERED` or `REJECTED`

---

## 5. API Reference

Base URL: `http://localhost:8000/api/v1`
Auth: `Authorization: Bearer <token>` on all routes except login.

### Auth
```
POST   /auth/login                          Body: {email, password} → {token, user}
GET    /auth/me                             → {id, name, role, email}
```

### Job Descriptions
```
POST   /jds                                 HR: create JD
GET    /jds                                 All: list open JDs
GET    /jds/{id}                            All: JD detail (includes eval criteria)
PATCH  /jds/{id}                            HR: update JD or close it
GET    /jds/{id}/applications               HR: applications for this JD
```

### Applications
```
POST   /applications                        Candidate: apply (multipart: jd_id + resume file)
GET    /applications/mine                   Candidate: own applications + statuses
GET    /applications/{id}                   HR/Candidate: application detail
PATCH  /applications/{id}/status            HR: update status
```

### Interviews
```
POST   /interviews                          HR: create interview for application
GET    /interviews                          HR: all | Employee: assigned only
GET    /interviews/{id}                     HR/Employee: full interview package
PATCH  /interviews/{id}                     HR: update time / notes / status
GET    /interviews/{id}/availability        HR: available employees for this interview's time slot
```

### Assignment Requests
```
POST   /interviews/{id}/assign              HR: send requests {employee_ids: [...]}
GET    /assignment-requests/mine            Employee: own requests (pending + history)
PATCH  /assignment-requests/{id}/respond    Employee: {action: "ACCEPT" | "DECLINE"}
```

### Feedback
```
POST   /interviews/{id}/feedback            Employee: submit feedback
GET    /interviews/{id}/feedback            HR: view feedback
```

### Notifications
```
GET    /notifications                       Current user's notifications
PATCH  /notifications/{id}/read             Mark one as read
PATCH  /notifications/read-all             Mark all as read
```

---

## 6. Frontend Structure

**Tech:** React + Vite · React Router v6 · TailwindCSS · Axios · Context API

### Routes

```
/login

/hr/jds                             JD list + Create button
/hr/jds/new                         Create JD form (with eval criteria builder)
/hr/jds/:id                         JD detail + applications table
/hr/jds/:id/applications/:aid       Application detail (resume, status update)
/hr/interviews                      All interviews table (filterable by status)
/hr/interviews/:id                  Interview detail: assign, view feedback

/employee/requests                  Assignment request inbox
/employee/requests/:id              Request detail: full package + Accept/Decline
/employee/interviews                My assigned interviews
/employee/interviews/:id            Interview detail + feedback form

/candidate/jobs                     Open JDs list
/candidate/jobs/:id                 JD detail + Apply (resume upload)
/candidate/applications             My applications + status tracker
```

### Shared Components
- `NotificationBell` — badge count + dropdown (HR and Employee navbar)
- `StatusBadge` — colored pill for Application/Interview status values
- `ResumeViewer` — PDF embed or download link
- `FeedbackForm` — dynamically renders score rows from JD `evaluation_criteria`
- `AvailabilityFilter` — employee picker showing conflict-free employees for a time window
- `ProtectedRoute` — role-based route wrapper, redirects on mismatch

---

## 7. Google Calendar Link Format

No OAuth required. On interview assignment acceptance, generate a URL:

```
https://calendar.google.com/calendar/render
  ?action=TEMPLATE
  &text=<JD title> Interview - <Candidate name>
  &dates=<start_datetime>/<end_datetime>   (format: 20260218T100000Z)
  &details=<HR notes + candidate profile link>
  &location=Online
```

Store this URL in `Interview.google_calendar_link`. Employee sees a "Add to Google Calendar" button that opens this URL in a new tab.

---

## 8. Out of Scope (Hackathon)

- Real Google OAuth / Calendar API
- Email notifications
- Real-time WebSocket notifications (polling or manual refresh instead)
- Multi-company / multi-tenant support
- User signup / account management
- Resume parsing with AI (existing prototype feature — not included in this redesign)
- Payment / offer letter flows
- Mobile app
