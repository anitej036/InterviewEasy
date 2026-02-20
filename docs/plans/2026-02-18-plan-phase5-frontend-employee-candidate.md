# Phase 5: Frontend — Employee & Candidate — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement all Employee pages (request inbox, request detail with Accept/Decline, interview list, feedback form) and all Candidate pages (job list, job detail with apply, application tracker).

**Prerequisite:** Phase 4 complete. HR flows working end-to-end.

---

## PART A: Employee Pages

---

### Task 1: Employee — Request Inbox

**Files:**
- Modify: `frontend/src/pages/employee/RequestInbox.jsx`

**Step 1: Implement RequestInbox.jsx**

```jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import { myRequests } from '../../api/assignmentRequests'

export default function EmployeeRequestInbox() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    myRequests()
      .then(setRequests)
      .finally(() => setLoading(false))
  }, [])

  const pending = requests.filter((r) => r.status === 'PENDING')
  const past = requests.filter((r) => r.status !== 'PENDING')

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">
          Assignment Requests
          {pending.length > 0 && (
            <span className="ml-2 bg-red-500 text-white text-sm rounded-full px-2 py-0.5">
              {pending.length}
            </span>
          )}
        </h1>

        {loading && <p className="text-gray-500">Loading...</p>}

        {pending.length > 0 && (
          <div className="mb-8">
            <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">Pending</h2>
            <div className="bg-white rounded-lg border border-gray-200 divide-y">
              {pending.map((req) => (
                <Link
                  key={req.id}
                  to={`/employee/requests/${req.id}`}
                  className="flex items-center justify-between p-4 hover:bg-gray-50"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">Interview Assignment Request</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Requested {new Date(req.requested_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={req.status} />
                    <span className="text-gray-400 text-sm">→</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {past.length > 0 && (
          <div>
            <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">Past</h2>
            <div className="bg-white rounded-lg border border-gray-200 divide-y">
              {past.map((req) => (
                <Link
                  key={req.id}
                  to={`/employee/requests/${req.id}`}
                  className="flex items-center justify-between p-4 hover:bg-gray-50"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">Interview Assignment Request</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Responded {req.responded_at ? new Date(req.responded_at).toLocaleString() : '—'}
                    </p>
                  </div>
                  <StatusBadge status={req.status} />
                </Link>
              ))}
            </div>
          </div>
        )}

        {!loading && requests.length === 0 && (
          <p className="text-gray-500 text-sm text-center mt-12">No assignment requests yet.</p>
        )}
      </div>
    </div>
  )
}
```

**Step 2: Commit**

```bash
git add frontend/src/pages/employee/RequestInbox.jsx
git commit -m "feat: employee request inbox"
```

---

### Task 2: Employee — Request Detail (Accept/Decline)

**Files:**
- Modify: `frontend/src/pages/employee/RequestDetail.jsx`

**Step 1: Implement RequestDetail.jsx**

```jsx
import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import { myRequests, respondToRequest } from '../../api/assignmentRequests'
import { getInterview } from '../../api/interviews'
import { getJD } from '../../api/jds'

export default function EmployeeRequestDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [request, setRequest] = useState(null)
  const [interview, setInterview] = useState(null)
  const [jd, setJD] = useState(null)
  const [loading, setLoading] = useState(true)
  const [responding, setResponding] = useState(null) // 'ACCEPT' | 'DECLINE' | null

  useEffect(() => {
    // Fetch request by filtering from the list (no single GET endpoint)
    myRequests().then(async (requests) => {
      const req = requests.find((r) => r.id === id)
      if (!req) return
      setRequest(req)
      const interviewData = await getInterview(req.interview_id)
      setInterview(interviewData)
      const jdData = await getJD(interviewData.jd_id)
      setJD(jdData)
    }).finally(() => setLoading(false))
  }, [id])

  const handleRespond = async (action) => {
    setResponding(action)
    try {
      await respondToRequest(id, action)
      navigate('/employee/requests')
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to respond')
    } finally {
      setResponding(null)
    }
  }

  if (loading) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-gray-500">Loading...</p></div>
  if (!request || !interview || !jd) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-red-500">Request not found</p></div>

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate('/employee/requests')} className="text-gray-500 hover:text-gray-700 text-sm">← Back</button>
          <h1 className="text-2xl font-bold text-gray-900">Assignment Request</h1>
          <StatusBadge status={request.status} />
        </div>

        {/* Interview Details */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-4">
          <h2 className="font-semibold text-gray-900 mb-4">Interview Details</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-gray-500 uppercase">Scheduled Time</p>
              <p className="font-medium mt-0.5">
                {interview.scheduled_at ? new Date(interview.scheduled_at).toLocaleString() : 'TBD'}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Duration</p>
              <p className="font-medium mt-0.5">{interview.duration_minutes} minutes</p>
            </div>
          </div>
          {interview.hr_notes && (
            <div className="mt-3">
              <p className="text-xs text-gray-500 uppercase mb-1">HR Notes</p>
              <p className="text-sm text-gray-700 bg-yellow-50 border border-yellow-100 rounded p-3">
                {interview.hr_notes}
              </p>
            </div>
          )}
        </div>

        {/* JD Details */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-4">
          <h2 className="font-semibold text-gray-900 mb-4">Job Description: {jd.title}</h2>
          <div className="space-y-3 text-sm">
            <div>
              <p className="text-xs text-gray-500 uppercase mb-1">Description</p>
              <p className="text-gray-700">{jd.description}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase mb-1">Skills Required</p>
              <div className="flex flex-wrap gap-1">
                {jd.skills_required.map((s) => (
                  <span key={s} className="bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded">{s}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Evaluation Criteria */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">What You Will Evaluate</h2>
          <div className="space-y-2">
            {jd.evaluation_criteria.map((c, i) => (
              <div key={i} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-800">{c.name}</p>
                  {c.description && <p className="text-xs text-gray-500 mt-0.5">{c.description}</p>}
                </div>
                <span className="text-xs font-medium text-gray-600 bg-white border rounded px-2 py-1">
                  /{c.max_score}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        {request.status === 'PENDING' && (
          <div className="flex gap-3">
            <button
              onClick={() => handleRespond('ACCEPT')}
              disabled={responding !== null}
              className="bg-green-600 text-white px-6 py-2.5 rounded-md font-medium text-sm hover:bg-green-700 disabled:opacity-50"
            >
              {responding === 'ACCEPT' ? 'Accepting...' : 'Accept Assignment'}
            </button>
            <button
              onClick={() => handleRespond('DECLINE')}
              disabled={responding !== null}
              className="bg-white text-red-600 border border-red-300 px-6 py-2.5 rounded-md font-medium text-sm hover:bg-red-50 disabled:opacity-50"
            >
              {responding === 'DECLINE' ? 'Declining...' : 'Decline'}
            </button>
          </div>
        )}

        {request.status === 'ACCEPTED' && interview.google_calendar_link && (
          <a
            href={interview.google_calendar_link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 bg-white border border-gray-200 text-gray-700 px-4 py-2 rounded-md text-sm font-medium hover:bg-gray-50"
          >
            📅 Add to Google Calendar
          </a>
        )}
      </div>
    </div>
  )
}
```

**Step 2: Verify**

HR sends assignment request → login as Employee → open inbox → click request → see full package (interview details, JD, eval criteria, HR notes) → Accept → redirects to inbox.

**Step 3: Commit**

```bash
git add frontend/src/pages/employee/RequestDetail.jsx
git commit -m "feat: employee request detail with full package and accept/decline"
```

---

### Task 3: Employee — Interview List

**Files:**
- Modify: `frontend/src/pages/employee/InterviewList.jsx`

**Step 1: Implement InterviewList.jsx**

```jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import { listInterviews } from '../../api/interviews'

export default function EmployeeInterviewList() {
  const [interviews, setInterviews] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    listInterviews().then(setInterviews).finally(() => setLoading(false))
  }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">My Interviews</h1>
        {loading && <p className="text-gray-500">Loading...</p>}
        <div className="bg-white rounded-lg border border-gray-200 divide-y">
          {interviews.map((interview) => (
            <Link
              key={interview.id}
              to={`/employee/interviews/${interview.id}`}
              className="flex items-center justify-between p-4 hover:bg-gray-50"
            >
              <div>
                <p className="text-sm font-medium text-gray-900">
                  Interview #{interview.id.slice(0, 8)}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {interview.scheduled_at
                    ? new Date(interview.scheduled_at).toLocaleString()
                    : 'Time TBD'}{' '}
                  · {interview.duration_minutes} min
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={interview.status} />
                {interview.google_calendar_link && (
                  <a
                    href={interview.google_calendar_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    📅 Calendar
                  </a>
                )}
                <span className="text-gray-400">→</span>
              </div>
            </Link>
          ))}
          {!loading && interviews.length === 0 && (
            <p className="p-8 text-center text-gray-500 text-sm">No assigned interviews yet.</p>
          )}
        </div>
      </div>
    </div>
  )
}
```

**Step 2: Commit**

```bash
git add frontend/src/pages/employee/InterviewList.jsx
git commit -m "feat: employee interview list with calendar link"
```

---

### Task 4: Employee — Interview Detail + Feedback Form

**Files:**
- Modify: `frontend/src/pages/employee/InterviewDetail.jsx`
- Create: `frontend/src/components/FeedbackForm.jsx`

**Step 1: Create FeedbackForm.jsx**

```jsx
import { useState } from 'react'
import { submitFeedback } from '../api/feedback'

export default function FeedbackForm({ interviewId, evaluationCriteria, onSubmitted }) {
  const [scores, setScores] = useState(
    evaluationCriteria.map((c) => ({ criteria_name: c.name, score: 0, comment: '' }))
  )
  const [recommendation, setRecommendation] = useState('MAYBE')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const updateScore = (index, field, value) => {
    setScores((prev) => prev.map((s, i) => (i === index ? { ...s, [field]: value } : s)))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await submitFeedback(interviewId, {
        scores: scores.map((s) => ({ ...s, score: Number(s.score) })),
        overall_recommendation: recommendation,
      })
      onSubmitted()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit feedback')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">{error}</div>
      )}

      {evaluationCriteria.map((criterion, i) => (
        <div key={i} className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-start justify-between mb-2">
            <div>
              <p className="text-sm font-semibold text-gray-800">{criterion.name}</p>
              {criterion.description && (
                <p className="text-xs text-gray-500 mt-0.5">{criterion.description}</p>
              )}
            </div>
            <div className="flex items-center gap-1 ml-4">
              <input
                type="number"
                min={0}
                max={criterion.max_score}
                value={scores[i].score}
                onChange={(e) => updateScore(i, 'score', e.target.value)}
                className="w-16 border border-gray-300 rounded px-2 py-1 text-sm text-center font-bold"
                required
              />
              <span className="text-xs text-gray-500">/ {criterion.max_score}</span>
            </div>
          </div>
          <textarea
            placeholder="Comments (optional)"
            value={scores[i].comment}
            onChange={(e) => updateScore(i, 'comment', e.target.value)}
            rows={2}
            className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
          />
        </div>
      ))}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Overall Recommendation</label>
        <div className="flex gap-3">
          {['HIRE', 'MAYBE', 'REJECT'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRecommendation(r)}
              className={`px-4 py-2 rounded-md text-sm font-medium border transition-colors ${
                recommendation === r
                  ? r === 'HIRE' ? 'bg-green-600 text-white border-green-600'
                    : r === 'REJECT' ? 'bg-red-600 text-white border-red-600'
                    : 'bg-yellow-500 text-white border-yellow-500'
                  : 'border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="bg-blue-600 text-white px-6 py-2.5 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50 w-full"
      >
        {submitting ? 'Submitting...' : 'Submit Feedback'}
      </button>
    </form>
  )
}
```

**Step 2: Implement employee InterviewDetail.jsx**

```jsx
import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import FeedbackForm from '../../components/FeedbackForm'
import { getInterview } from '../../api/interviews'
import { getJD } from '../../api/jds'
import { getFeedback } from '../../api/feedback'

export default function EmployeeInterviewDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [interview, setInterview] = useState(null)
  const [jd, setJD] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadData = async () => {
    const interviewData = await getInterview(id)
    setInterview(interviewData)
    const jdData = await getJD(interviewData.jd_id)
    setJD(jdData)
    if (interviewData.status === 'COMPLETED') {
      getFeedback(id).then(setFeedback).catch(() => {})
    }
  }

  useEffect(() => {
    loadData().finally(() => setLoading(false))
  }, [id])

  if (loading) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-gray-500">Loading...</p></div>
  if (!interview || !jd) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate('/employee/interviews')} className="text-gray-500 hover:text-gray-700 text-sm">← Back</button>
          <h1 className="text-2xl font-bold text-gray-900">Interview: {jd.title}</h1>
          <StatusBadge status={interview.status} />
        </div>

        {/* Interview info */}
        <div className="bg-white rounded-lg border border-gray-200 p-5 mb-4">
          <div className="grid grid-cols-2 gap-4 text-sm mb-3">
            <div>
              <p className="text-xs text-gray-500 uppercase">Scheduled</p>
              <p className="font-medium mt-0.5">{interview.scheduled_at ? new Date(interview.scheduled_at).toLocaleString() : '—'}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Duration</p>
              <p className="font-medium mt-0.5">{interview.duration_minutes} min</p>
            </div>
          </div>
          {interview.hr_notes && (
            <div>
              <p className="text-xs text-gray-500 uppercase mb-1">HR Notes</p>
              <p className="text-sm text-gray-700 bg-yellow-50 border border-yellow-100 rounded p-2">{interview.hr_notes}</p>
            </div>
          )}
          {interview.google_calendar_link && (
            <a
              href={interview.google_calendar_link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-3 text-sm text-blue-600 hover:underline"
            >
              📅 Add to Google Calendar
            </a>
          )}
        </div>

        {/* Feedback section */}
        {interview.status === 'COMPLETED' && (
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-900 mb-4">
              {feedback ? 'Feedback Submitted' : 'Submit Feedback'}
            </h2>
            {feedback ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">Your recommendation:</span>
                  <StatusBadge status={feedback.overall_recommendation} />
                </div>
                {feedback.scores.map((s, i) => (
                  <div key={i} className="bg-gray-50 rounded p-3 text-sm">
                    <div className="flex justify-between">
                      <span className="font-medium">{s.criteria_name}</span>
                      <span className="font-bold text-blue-600">{s.score}</span>
                    </div>
                    {s.comment && <p className="text-gray-500 text-xs mt-1">{s.comment}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <FeedbackForm
                interviewId={id}
                evaluationCriteria={jd.evaluation_criteria}
                onSubmitted={() => loadData()}
              />
            )}
          </div>
        )}

        {interview.status === 'SCHEDULED' && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-700">
            Interview is scheduled. After the interview, HR will mark it as Completed and you will be able to submit feedback.
          </div>
        )}
      </div>
    </div>
  )
}
```

**Step 3: Verify full employee flow**

1. HR sends request → Employee sees it in inbox with badge count
2. Employee opens request → sees full package → clicks Accept
3. Redirected to inbox → request now ACCEPTED
4. Employee opens "My Interviews" → sees interview with Calendar link
5. HR marks interview COMPLETED → Employee refreshes interview page → sees feedback form
6. Employee fills scores per JD criteria → selects HIRE/REJECT/MAYBE → submits
7. HR opens interview detail → sees submitted feedback

**Step 4: Commit**

```bash
git add frontend/src/pages/employee/ frontend/src/components/FeedbackForm.jsx
git commit -m "feat: employee interview detail and feedback form"
```

---

## PART B: Candidate Pages

---

### Task 5: Candidate — Job List

**Files:**
- Modify: `frontend/src/pages/candidate/JobList.jsx`

**Step 1: Implement JobList.jsx**

```jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import { listJDs } from '../../api/jds'

export default function CandidateJobList() {
  const [jds, setJDs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    listJDs().then(setJDs).finally(() => setLoading(false))
  }, [])

  const openJDs = jds.filter((jd) => jd.status === 'OPEN')

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Open Positions</h1>
        {loading && <p className="text-gray-500">Loading...</p>}
        <div className="space-y-3">
          {openJDs.map((jd) => (
            <Link
              key={jd.id}
              to={`/candidate/jobs/${jd.id}`}
              className="block bg-white rounded-lg border border-gray-200 p-5 hover:border-blue-300 hover:shadow-sm transition-all"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-semibold text-gray-900 text-lg">{jd.title}</h2>
                  <p className="text-sm text-gray-500 mt-1 line-clamp-2">{jd.description}</p>
                  <div className="flex flex-wrap gap-1 mt-3">
                    {jd.skills_required.map((s) => (
                      <span key={s} className="bg-blue-50 text-blue-700 text-xs px-2 py-0.5 rounded">{s}</span>
                    ))}
                  </div>
                </div>
                <span className="text-blue-600 text-sm font-medium ml-4 whitespace-nowrap">Apply →</span>
              </div>
            </Link>
          ))}
          {!loading && openJDs.length === 0 && (
            <p className="text-gray-500 text-sm text-center mt-12">No open positions at the moment.</p>
          )}
        </div>
      </div>
    </div>
  )
}
```

**Step 2: Commit**

```bash
git add frontend/src/pages/candidate/JobList.jsx
git commit -m "feat: candidate job list"
```

---

### Task 6: Candidate — Job Detail + Apply

**Files:**
- Modify: `frontend/src/pages/candidate/JobDetail.jsx`

**Step 1: Implement JobDetail.jsx**

```jsx
import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import { getJD } from '../../api/jds'
import { applyToJD, myApplications } from '../../api/applications'

export default function CandidateJobDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [jd, setJD] = useState(null)
  const [loading, setLoading] = useState(true)
  const [alreadyApplied, setAlreadyApplied] = useState(false)
  const [resume, setResume] = useState(null)
  const [applying, setApplying] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getJD(id), myApplications()])
      .then(([jdData, apps]) => {
        setJD(jdData)
        setAlreadyApplied(apps.some((a) => a.jd_id === id))
      })
      .finally(() => setLoading(false))
  }, [id])

  const handleApply = async (e) => {
    e.preventDefault()
    if (!resume) { setError('Please select a PDF resume'); return }
    setError('')
    setApplying(true)
    try {
      await applyToJD(id, resume)
      navigate('/candidate/applications')
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit application')
    } finally {
      setApplying(false)
    }
  }

  if (loading) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-gray-500">Loading...</p></div>
  if (!jd) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <button onClick={() => navigate('/candidate/jobs')} className="text-gray-500 hover:text-gray-700 text-sm mb-4 block">
          ← Back to jobs
        </button>

        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{jd.title}</h1>

          <div className="flex flex-wrap gap-1 mb-4">
            {jd.skills_required.map((s) => (
              <span key={s} className="bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded">{s}</span>
            ))}
          </div>

          <div className="space-y-4 text-sm">
            <div>
              <h3 className="font-semibold text-gray-700 mb-1">Description</h3>
              <p className="text-gray-600 whitespace-pre-wrap">{jd.description}</p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-700 mb-1">Requirements</h3>
              <p className="text-gray-600 whitespace-pre-wrap">{jd.requirements}</p>
            </div>
          </div>
        </div>

        {/* Apply section */}
        {jd.status === 'CLOSED' ? (
          <div className="bg-gray-100 rounded-lg p-4 text-sm text-gray-600 text-center">
            This position is closed and no longer accepting applications.
          </div>
        ) : alreadyApplied ? (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-sm text-green-700 text-center">
            ✓ You have already applied to this position.{' '}
            <button onClick={() => navigate('/candidate/applications')} className="underline hover:no-underline">
              View your application
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-900 mb-4">Apply for this Position</h2>
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4 text-sm">{error}</div>
            )}
            <form onSubmit={handleApply}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Resume (PDF)</label>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => setResume(e.target.files[0])}
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={applying}
                className="w-full bg-blue-600 text-white py-2.5 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {applying ? 'Submitting...' : 'Submit Application'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
```

**Step 2: Commit**

```bash
git add frontend/src/pages/candidate/JobDetail.jsx
git commit -m "feat: candidate job detail with apply form"
```

---

### Task 7: Candidate — My Applications

**Files:**
- Modify: `frontend/src/pages/candidate/ApplicationList.jsx`

**Step 1: Implement ApplicationList.jsx**

```jsx
import { useState, useEffect } from 'react'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import { myApplications } from '../../api/applications'
import { getJD } from '../../api/jds'

const STATUS_ORDER = ['APPLIED', 'SCREENING', 'INTERVIEW_SCHEDULED', 'INTERVIEWED', 'OFFERED', 'REJECTED']

function StatusTimeline({ currentStatus }) {
  const currentIndex = STATUS_ORDER.indexOf(currentStatus)
  const showStatuses = currentStatus === 'REJECTED'
    ? STATUS_ORDER.slice(0, currentIndex + 1)
    : STATUS_ORDER.filter((s) => s !== 'REJECTED')

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {showStatuses.map((status, i) => {
        const idx = STATUS_ORDER.indexOf(status)
        const isDone = idx <= currentIndex && currentStatus !== 'REJECTED'
        const isCurrent = status === currentStatus
        const isRejected = currentStatus === 'REJECTED' && status === 'REJECTED'

        return (
          <div key={status} className="flex items-center gap-1">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
              isRejected ? 'bg-red-100 text-red-700'
              : isCurrent ? 'bg-blue-600 text-white'
              : isDone ? 'bg-green-100 text-green-700'
              : 'bg-gray-100 text-gray-400'
            }`}>
              {status.replace(/_/g, ' ')}
            </span>
            {i < showStatuses.length - 1 && (
              <span className="text-gray-300 text-xs">→</span>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function CandidateApplicationList() {
  const [applications, setApplications] = useState([])
  const [jdMap, setJDMap] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    myApplications().then(async (apps) => {
      setApplications(apps)
      // Fetch JD details for each application
      const jdIds = [...new Set(apps.map((a) => a.jd_id))]
      const jds = await Promise.all(jdIds.map((jdId) => getJD(jdId)))
      const map = {}
      jds.forEach((jd) => { map[jd.id] = jd })
      setJDMap(map)
    }).finally(() => setLoading(false))
  }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">My Applications</h1>
        {loading && <p className="text-gray-500">Loading...</p>}
        <div className="space-y-4">
          {applications.map((app) => {
            const jd = jdMap[app.jd_id]
            return (
              <div key={app.id} className="bg-white rounded-lg border border-gray-200 p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h2 className="font-semibold text-gray-900">
                      {jd ? jd.title : 'Loading...'}
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Applied {new Date(app.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <StatusBadge status={app.status} />
                </div>
                <StatusTimeline currentStatus={app.status} />
              </div>
            )
          })}
          {!loading && applications.length === 0 && (
            <p className="text-gray-500 text-sm text-center mt-12">
              No applications yet.{' '}
              <a href="/candidate/jobs" className="text-blue-600 hover:underline">Browse open positions</a>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
```

**Step 2: Verify full candidate flow**

1. Login as Candidate → browse open jobs → open a JD → upload PDF → submit application
2. Application list shows with `APPLIED` status and status timeline
3. HR moves status → refresh page → see updated step in timeline

**Step 3: Commit**

```bash
git add frontend/src/pages/candidate/
git commit -m "feat: candidate job list, job detail with apply, application tracker with status timeline"
git push
```

---

## Phase 5 Complete

At the end of this phase you have every page implemented:

**Employee:**
- Request inbox with pending/past separation and unread count badge
- Request detail with full package (interview info, JD, eval criteria, HR notes) + Accept/Decline buttons + Calendar link after accept
- Interview list with Calendar links
- Interview detail with FeedbackForm (dynamic per JD criteria) after interview COMPLETED

**Candidate:**
- Job list showing open positions only
- Job detail with apply form (PDF upload) — blocks if already applied or JD closed
- Application list with visual status timeline (pipeline progress)

**Shared component added:**
- `FeedbackForm` — dynamically renders one score input + comment per JD evaluation criterion

**Next:** `2026-02-18-plan-phase6-integration.md`
