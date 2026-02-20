# Phase 4: Frontend — HR Dashboard — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement all HR pages — JD list/create, JD detail with application pipeline, application detail with interview scheduling, interview list, and interview detail with interviewer assignment and feedback viewer.

**Prerequisite:** Phase 3 complete. Login works, Navbar renders, all page stubs exist.

**Architecture:** Each page fetches its own data via the API modules from `src/api/`. Local `useState` for data, no global state manager. Forms are controlled components. Loading and error states on every data fetch.

---

### Task 1: HR — JD List Page

**Files:**
- Modify: `frontend/src/pages/hr/JDList.jsx`

**Step 1: Implement JDList.jsx**

```jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import { listJDs } from '../../api/jds'

export default function HRJDList() {
  const [jds, setJDs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    listJDs()
      .then(setJDs)
      .catch(() => setError('Failed to load job descriptions'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-5xl mx-auto p-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Job Descriptions</h1>
          <Link
            to="/hr/jds/new"
            className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700"
          >
            + Create JD
          </Link>
        </div>

        {loading && <p className="text-gray-500">Loading...</p>}
        {error && <p className="text-red-500">{error}</p>}

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 divide-y">
          {jds.map((jd) => (
            <Link
              key={jd.id}
              to={`/hr/jds/${jd.id}`}
              className="flex items-center justify-between p-4 hover:bg-gray-50"
            >
              <div>
                <h2 className="font-semibold text-gray-900">{jd.title}</h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  {jd.skills_required.slice(0, 3).join(', ')}
                  {jd.skills_required.length > 3 && ` +${jd.skills_required.length - 3} more`}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <StatusBadge status={jd.status} />
                <span className="text-sm text-gray-400">
                  {new Date(jd.created_at).toLocaleDateString()}
                </span>
                <span className="text-gray-400">→</span>
              </div>
            </Link>
          ))}
          {!loading && jds.length === 0 && (
            <p className="p-8 text-center text-gray-500">
              No job descriptions yet.{' '}
              <Link to="/hr/jds/new" className="text-blue-600 hover:underline">Create one</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
```

**Step 2: Verify**

Login as HR → navigate to `/hr/jds` → see list (empty is fine). "Create JD" button visible.

**Step 3: Commit**

```bash
git add frontend/src/pages/hr/JDList.jsx
git commit -m "feat: HR JD list page"
```

---

### Task 2: HR — Create JD Page

**Files:**
- Modify: `frontend/src/pages/hr/JDCreate.jsx`

**Step 1: Implement JDCreate.jsx**

```jsx
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import { createJD } from '../../api/jds'

function CriteriaBuilder({ criteria, onChange }) {
  const add = () =>
    onChange([...criteria, { name: '', description: '', max_score: 10 }])

  const update = (index, field, value) => {
    const updated = criteria.map((c, i) =>
      i === index ? { ...c, [field]: field === 'max_score' ? Number(value) : value } : c
    )
    onChange(updated)
  }

  const remove = (index) => onChange(criteria.filter((_, i) => i !== index))

  return (
    <div>
      <div className="space-y-3">
        {criteria.map((c, i) => (
          <div key={i} className="flex gap-2 items-start bg-gray-50 p-3 rounded-md">
            <div className="flex-1 grid grid-cols-3 gap-2">
              <input
                placeholder="Criterion name (e.g. Technical Depth)"
                value={c.name}
                onChange={(e) => update(i, 'name', e.target.value)}
                className="border border-gray-300 rounded px-2 py-1.5 text-sm col-span-1"
                required
              />
              <input
                placeholder="Description"
                value={c.description}
                onChange={(e) => update(i, 'description', e.target.value)}
                className="border border-gray-300 rounded px-2 py-1.5 text-sm col-span-1"
              />
              <input
                type="number"
                min={1}
                max={100}
                placeholder="Max score"
                value={c.max_score}
                onChange={(e) => update(i, 'max_score', e.target.value)}
                className="border border-gray-300 rounded px-2 py-1.5 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => remove(i)}
              className="text-red-400 hover:text-red-600 text-sm mt-1.5"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={add}
        className="mt-3 text-sm text-blue-600 hover:underline"
      >
        + Add criterion
      </button>
    </div>
  )
}

export default function HRJDCreate() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    title: '',
    description: '',
    requirements: '',
    skills_required: '',
    evaluation_criteria: [{ name: 'Technical Depth', description: 'System design and coding ability', max_score: 10 }],
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.evaluation_criteria.length === 0) {
      setError('Add at least one evaluation criterion')
      return
    }
    setLoading(true)
    try {
      const jd = await createJD({
        ...form,
        skills_required: form.skills_required.split(',').map((s) => s.trim()).filter(Boolean),
      })
      navigate(`/hr/jds/${jd.id}`)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create JD')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Create Job Description</h1>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Job Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g. Senior Backend Engineer"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={4}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Requirements</label>
            <textarea
              value={form.requirements}
              onChange={(e) => setForm({ ...form, requirements: e.target.value })}
              rows={3}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="5+ years Python, experience with distributed systems..."
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Skills Required <span className="text-gray-400 font-normal">(comma-separated)</span>
            </label>
            <input
              value={form.skills_required}
              onChange={(e) => setForm({ ...form, skills_required: e.target.value })}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Python, FastAPI, PostgreSQL, Docker"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Evaluation Criteria</label>
            <p className="text-xs text-gray-500 mb-2">
              These criteria will be shown to the interviewer during feedback submission.
            </p>
            <CriteriaBuilder
              criteria={form.evaluation_criteria}
              onChange={(c) => setForm({ ...form, evaluation_criteria: c })}
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 text-white px-6 py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create JD'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/hr/jds')}
              className="text-gray-600 px-6 py-2 rounded-md text-sm font-medium hover:bg-gray-100"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
```

**Step 2: Verify**

Login as HR → click "Create JD" → fill form with at least one criterion → submit → redirects to JD detail page.

**Step 3: Commit**

```bash
git add frontend/src/pages/hr/JDCreate.jsx
git commit -m "feat: HR create JD form with eval criteria builder"
```

---

### Task 3: HR — JD Detail Page

**Files:**
- Modify: `frontend/src/pages/hr/JDDetail.jsx`

**Step 1: Implement JDDetail.jsx**

```jsx
import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import { getJD, updateJD, getJDApplications } from '../../api/jds'

export default function HRJDDetail() {
  const { id } = useParams()
  const [jd, setJD] = useState(null)
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    Promise.all([getJD(id), getJDApplications(id)])
      .then(([jdData, apps]) => {
        setJD(jdData)
        setApplications(apps)
      })
      .catch(() => setError('Failed to load JD'))
      .finally(() => setLoading(false))
  }, [id])

  const handleClose = async () => {
    if (!window.confirm('Close this JD? It will no longer accept applications.')) return
    setClosing(true)
    try {
      const updated = await updateJD(id, { status: 'CLOSED' })
      setJD(updated)
    } catch {
      setError('Failed to close JD')
    } finally {
      setClosing(false)
    }
  }

  if (loading) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-gray-500">Loading...</p></div>
  if (error) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-red-500">{error}</p></div>

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-5xl mx-auto p-8">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-2xl font-bold text-gray-900">{jd.title}</h1>
              <StatusBadge status={jd.status} />
            </div>
            <p className="text-sm text-gray-500">
              Created {new Date(jd.created_at).toLocaleDateString()}
            </p>
          </div>
          {jd.status === 'OPEN' && (
            <button
              onClick={handleClose}
              disabled={closing}
              className="text-sm text-red-600 border border-red-200 px-4 py-2 rounded-md hover:bg-red-50 disabled:opacity-50"
            >
              Close JD
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-6">
          {/* Left: JD details */}
          <div className="col-span-1 space-y-4">
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-700 mb-2 text-sm uppercase tracking-wide">Description</h3>
              <p className="text-sm text-gray-600 whitespace-pre-wrap">{jd.description}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-700 mb-2 text-sm uppercase tracking-wide">Requirements</h3>
              <p className="text-sm text-gray-600 whitespace-pre-wrap">{jd.requirements}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-700 mb-2 text-sm uppercase tracking-wide">Skills</h3>
              <div className="flex flex-wrap gap-1">
                {jd.skills_required.map((s) => (
                  <span key={s} className="bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded">{s}</span>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-700 mb-2 text-sm uppercase tracking-wide">Eval Criteria</h3>
              <div className="space-y-2">
                {jd.evaluation_criteria.map((c, i) => (
                  <div key={i} className="text-sm">
                    <span className="font-medium text-gray-800">{c.name}</span>
                    <span className="text-gray-500 ml-1">(/{c.max_score})</span>
                    {c.description && <p className="text-gray-500 text-xs mt-0.5">{c.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Applications table */}
          <div className="col-span-2">
            <div className="bg-white rounded-lg border border-gray-200">
              <div className="px-4 py-3 border-b flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Applications ({applications.length})</h3>
              </div>
              {applications.length === 0 ? (
                <p className="p-8 text-center text-gray-500 text-sm">No applications yet.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-2 text-left">Candidate ID</th>
                      <th className="px-4 py-2 text-left">Status</th>
                      <th className="px-4 py-2 text-left">Applied</th>
                      <th className="px-4 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {applications.map((app) => (
                      <tr key={app.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono text-xs text-gray-600">
                          {app.candidate_id.slice(0, 8)}...
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={app.status} /></td>
                        <td className="px-4 py-3 text-gray-500">
                          {new Date(app.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            to={`/hr/jds/${id}/applications/${app.id}`}
                            className="text-blue-600 hover:underline text-xs"
                          >
                            View →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
```

**Step 2: Verify**

Create a JD → view its detail page → see description, skills, eval criteria on left, empty applications table on right.

**Step 3: Commit**

```bash
git add frontend/src/pages/hr/JDDetail.jsx
git commit -m "feat: HR JD detail page with applications table"
```

---

### Task 4: HR — Application Detail Page

**Files:**
- Modify: `frontend/src/pages/hr/ApplicationDetail.jsx`

**Step 1: Implement ApplicationDetail.jsx**

```jsx
import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import ResumeViewer from '../../components/ResumeViewer'
import { getApplication, updateApplicationStatus } from '../../api/applications'
import { createInterview } from '../../api/interviews'

const STATUSES = ['APPLIED', 'SCREENING', 'INTERVIEW_SCHEDULED', 'INTERVIEWED', 'OFFERED', 'REJECTED']

export default function HRApplicationDetail() {
  const { jdId, aid } = useParams()
  const navigate = useNavigate()
  const [application, setApplication] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Interview scheduling form
  const [showScheduleForm, setShowScheduleForm] = useState(false)
  const [scheduleForm, setScheduleForm] = useState({
    scheduled_at: '',
    duration_minutes: 60,
    hr_notes: '',
  })
  const [scheduling, setScheduling] = useState(false)

  useEffect(() => {
    getApplication(aid)
      .then(setApplication)
      .catch(() => setError('Failed to load application'))
      .finally(() => setLoading(false))
  }, [aid])

  const handleStatusChange = async (status) => {
    try {
      const updated = await updateApplicationStatus(aid, status)
      setApplication(updated)
    } catch {
      setError('Failed to update status')
    }
  }

  const handleScheduleInterview = async (e) => {
    e.preventDefault()
    setScheduling(true)
    try {
      await createInterview({
        application_id: aid,
        scheduled_at: new Date(scheduleForm.scheduled_at).toISOString(),
        duration_minutes: Number(scheduleForm.duration_minutes),
        hr_notes: scheduleForm.hr_notes || null,
      })
      navigate('/hr/interviews')
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to schedule interview')
    } finally {
      setScheduling(false)
    }
  }

  if (loading) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-gray-500">Loading...</p></div>
  if (error) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-red-500">{error}</p></div>

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate(`/hr/jds/${jdId}`)} className="text-gray-500 hover:text-gray-700 text-sm">← Back</button>
          <h1 className="text-2xl font-bold text-gray-900">Application Detail</h1>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide">Candidate ID</p>
              <p className="font-mono text-sm text-gray-700 mt-0.5">{application.candidate_id}</p>
            </div>
            <StatusBadge status={application.status} />
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">Resume</p>
            <ResumeViewer filePath={application.resume_file_path} />
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">Update Status</p>
            <div className="flex flex-wrap gap-2">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => handleStatusChange(s)}
                  disabled={application.status === s}
                  className={`text-xs px-3 py-1.5 rounded border font-medium transition-colors ${
                    application.status === s
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {s.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>

          {application.status !== 'INTERVIEW_SCHEDULED' &&
           application.status !== 'INTERVIEWED' &&
           application.status !== 'OFFERED' &&
           application.status !== 'REJECTED' && (
            <div>
              <button
                onClick={() => setShowScheduleForm(!showScheduleForm)}
                className="bg-purple-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-purple-700"
              >
                Schedule Interview
              </button>

              {showScheduleForm && (
                <form onSubmit={handleScheduleInterview} className="mt-4 space-y-3 bg-gray-50 p-4 rounded-lg">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Date & Time</label>
                    <input
                      type="datetime-local"
                      value={scheduleForm.scheduled_at}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, scheduled_at: e.target.value })}
                      className="border border-gray-300 rounded-md px-3 py-2 text-sm w-full"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Duration (minutes)</label>
                    <input
                      type="number"
                      min={15}
                      max={480}
                      value={scheduleForm.duration_minutes}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, duration_minutes: e.target.value })}
                      className="border border-gray-300 rounded-md px-3 py-2 text-sm w-32"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">HR Notes (optional)</label>
                    <textarea
                      value={scheduleForm.hr_notes}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, hr_notes: e.target.value })}
                      rows={2}
                      className="border border-gray-300 rounded-md px-3 py-2 text-sm w-full"
                      placeholder="Focus areas, context for the interviewer..."
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={scheduling}
                    className="bg-purple-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-purple-700 disabled:opacity-50"
                  >
                    {scheduling ? 'Scheduling...' : 'Confirm Schedule'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
```

**Step 2: Verify**

Apply as candidate → login as HR → open application → see resume link, status buttons, "Schedule Interview" button.

**Step 3: Commit**

```bash
git add frontend/src/pages/hr/ApplicationDetail.jsx
git commit -m "feat: HR application detail with status update and interview scheduling"
```

---

### Task 5: HR — Interview List Page

**Files:**
- Modify: `frontend/src/pages/hr/InterviewList.jsx`

**Step 1: Implement InterviewList.jsx**

```jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import { listInterviews } from '../../api/interviews'

export default function HRInterviewList() {
  const [interviews, setInterviews] = useState([])
  const [filter, setFilter] = useState('ALL')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    listInterviews()
      .then(setInterviews)
      .finally(() => setLoading(false))
  }, [])

  const filtered = filter === 'ALL' ? interviews : interviews.filter((i) => i.status === filter)

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-5xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">All Interviews</h1>

        {/* Status filter */}
        <div className="flex gap-2 mb-4">
          {['ALL', 'PENDING_ASSIGNMENT', 'SCHEDULED', 'COMPLETED', 'CANCELLED'].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`text-xs px-3 py-1.5 rounded-full border font-medium ${
                filter === s ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {s.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        {loading && <p className="text-gray-500">Loading...</p>}

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 divide-y">
          {filtered.map((interview) => (
            <Link
              key={interview.id}
              to={`/hr/interviews/${interview.id}`}
              className="flex items-center justify-between p-4 hover:bg-gray-50"
            >
              <div>
                <p className="text-sm font-medium text-gray-900">
                  Interview #{interview.id.slice(0, 8)}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {interview.scheduled_at
                    ? new Date(interview.scheduled_at).toLocaleString()
                    : 'Time not set'} · {interview.duration_minutes} min
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={interview.status} />
                <span className="text-gray-400 text-sm">→</span>
              </div>
            </Link>
          ))}
          {!loading && filtered.length === 0 && (
            <p className="p-8 text-center text-gray-500 text-sm">No interviews found.</p>
          )}
        </div>
      </div>
    </div>
  )
}
```

**Step 2: Commit**

```bash
git add frontend/src/pages/hr/InterviewList.jsx
git commit -m "feat: HR interview list with status filter"
```

---

### Task 6: HR — Interview Detail Page (Assign + Feedback Viewer)

**Files:**
- Modify: `frontend/src/pages/hr/InterviewDetail.jsx`
- Create: `frontend/src/components/AvailabilityFilter.jsx`

**Step 1: Create AvailabilityFilter.jsx**

```jsx
import { useState, useEffect } from 'react'
import { getAvailability, sendAssignmentRequests } from '../api/interviews'

export default function AvailabilityFilter({ interviewId, onAssigned }) {
  const [employees, setEmployees] = useState([])
  const [selected, setSelected] = useState([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getAvailability(interviewId)
      .then(setEmployees)
      .catch(() => setError('Failed to load availability'))
      .finally(() => setLoading(false))
  }, [interviewId])

  const toggle = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    )
  }

  const handleSend = async () => {
    if (selected.length === 0) return
    setSending(true)
    try {
      await sendAssignmentRequests(interviewId, selected)
      onAssigned()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to send requests')
    } finally {
      setSending(false)
    }
  }

  if (loading) return <p className="text-sm text-gray-500">Checking availability...</p>
  if (error) return <p className="text-sm text-red-500">{error}</p>

  return (
    <div>
      <p className="text-sm text-gray-600 mb-3">
        Select employees to send assignment requests. Green = available for this time slot.
      </p>
      <div className="space-y-2 mb-4">
        {employees.map((emp) => (
          <label key={emp.id} className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer ${
            emp.is_available ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50 opacity-60'
          }`}>
            <input
              type="checkbox"
              checked={selected.includes(emp.id)}
              onChange={() => emp.is_available && toggle(emp.id)}
              disabled={!emp.is_available}
              className="rounded"
            />
            <div>
              <p className="text-sm font-medium text-gray-900">{emp.name}</p>
              <p className="text-xs text-gray-500">{emp.email}</p>
            </div>
            <span className={`ml-auto text-xs font-medium ${emp.is_available ? 'text-green-600' : 'text-gray-400'}`}>
              {emp.is_available ? 'Available' : 'Busy'}
            </span>
          </label>
        ))}
      </div>
      <button
        onClick={handleSend}
        disabled={selected.length === 0 || sending}
        className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
      >
        {sending ? 'Sending...' : `Send Request to ${selected.length} employee${selected.length !== 1 ? 's' : ''}`}
      </button>
    </div>
  )
}
```

**Step 2: Implement InterviewDetail.jsx**

```jsx
import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import AvailabilityFilter from '../../components/AvailabilityFilter'
import { getInterview, updateInterview } from '../../api/interviews'
import { getFeedback } from '../../api/feedback'

export default function HRInterviewDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [interview, setInterview] = useState(null)
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showAssign, setShowAssign] = useState(false)
  const [markingComplete, setMarkingComplete] = useState(false)

  const loadData = async () => {
    const [interviewData] = await Promise.all([getInterview(id)])
    setInterview(interviewData)
    if (interviewData.status === 'COMPLETED') {
      getFeedback(id).then(setFeedback).catch(() => {})
    }
  }

  useEffect(() => {
    loadData().finally(() => setLoading(false))
  }, [id])

  const handleMarkComplete = async () => {
    if (!window.confirm('Mark this interview as completed?')) return
    setMarkingComplete(true)
    try {
      const updated = await updateInterview(id, { status: 'COMPLETED' })
      setInterview(updated)
      getFeedback(id).then(setFeedback).catch(() => {})
    } finally {
      setMarkingComplete(false)
    }
  }

  if (loading) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-gray-500">Loading...</p></div>
  if (!interview) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate('/hr/interviews')} className="text-gray-500 hover:text-gray-700 text-sm">← Back</button>
          <h1 className="text-2xl font-bold text-gray-900">Interview Detail</h1>
          <StatusBadge status={interview.status} />
        </div>

        {/* Interview Info */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-4 space-y-3">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-gray-500 uppercase">Scheduled</p>
              <p className="font-medium mt-0.5">
                {interview.scheduled_at ? new Date(interview.scheduled_at).toLocaleString() : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Duration</p>
              <p className="font-medium mt-0.5">{interview.duration_minutes} minutes</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">Interviewer</p>
              <p className="font-medium mt-0.5">
                {interview.interviewer_id ? interview.interviewer_id.slice(0, 8) + '...' : 'Not assigned yet'}
              </p>
            </div>
          </div>
          {interview.hr_notes && (
            <div>
              <p className="text-xs text-gray-500 uppercase mb-1">HR Notes</p>
              <p className="text-sm text-gray-700 bg-yellow-50 border border-yellow-100 rounded p-2">
                {interview.hr_notes}
              </p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="space-y-4">
          {interview.status === 'PENDING_ASSIGNMENT' && (
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">Assign Interviewer</h3>
                <button
                  onClick={() => setShowAssign(!showAssign)}
                  className="text-sm text-blue-600 hover:underline"
                >
                  {showAssign ? 'Hide' : 'Show availability'}
                </button>
              </div>
              {showAssign && (
                <AvailabilityFilter
                  interviewId={id}
                  onAssigned={() => {
                    setShowAssign(false)
                    loadData()
                  }}
                />
              )}
            </div>
          )}

          {interview.status === 'SCHEDULED' && (
            <button
              onClick={handleMarkComplete}
              disabled={markingComplete}
              className="bg-green-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-green-700 disabled:opacity-50"
            >
              Mark as Completed
            </button>
          )}

          {/* Feedback viewer */}
          {interview.status === 'COMPLETED' && (
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="font-semibold text-gray-900 mb-4">Interview Feedback</h3>
              {!feedback ? (
                <p className="text-sm text-gray-500">Feedback not submitted yet.</p>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600">Overall Recommendation:</span>
                    <StatusBadge status={feedback.overall_recommendation} />
                  </div>
                  <div className="space-y-3">
                    {feedback.scores.map((s, i) => (
                      <div key={i} className="bg-gray-50 rounded p-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-gray-800">{s.criteria_name}</span>
                          <span className="text-sm font-bold text-blue-600">{s.score}</span>
                        </div>
                        {s.comment && <p className="text-xs text-gray-500">{s.comment}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
```

**Step 3: Verify full HR flow**

1. HR creates JD → views detail
2. Candidate applies → HR opens application → schedules interview
3. HR opens interview → clicks "Show availability" → sees employee (available) → sends request
4. Employee accepts (tested in Phase 5) → HR refreshes interview → status SCHEDULED
5. HR marks complete → sees feedback section (empty until employee submits)

**Step 4: Commit**

```bash
git add frontend/src/pages/hr/ frontend/src/components/AvailabilityFilter.jsx
git commit -m "feat: HR interview detail with availability filter and feedback viewer"
git push
```

---

## Phase 4 Complete

At the end of this phase you have:
- HR JD list with "Create JD" button
- Create JD form with dynamic evaluation criteria builder
- JD detail page showing applications table
- Application detail with status update and interview scheduling form
- Interview list with status filter
- Interview detail with availability filter (AvailabilityFilter component), "Mark Complete" action, and feedback viewer

**Next:** `2026-02-18-plan-phase5-frontend-employee.md`
