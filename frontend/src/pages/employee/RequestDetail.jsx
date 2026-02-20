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
  const [error, setError] = useState('')
  const [responding, setResponding] = useState(null)

  useEffect(() => {
    const load = async () => {
      try {
        const requests = await myRequests()
        const req = requests.find((r) => r.id === id)
        if (!req) { setError('Request not found'); return }
        setRequest(req)
        const interviewData = await getInterview(req.interview_id)
        setInterview(interviewData)
        const jdData = await getJD(interviewData.jd_id)
        setJD(jdData)
      } catch {
        setError('Failed to load request details')
      }
    }
    load().finally(() => setLoading(false))
  }, [id])

  const handleRespond = async (action) => {
    setResponding(action)
    try {
      await respondToRequest(id, action)
      navigate('/employee/requests')
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to respond')
      setResponding(null)
    }
  }

  if (loading) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-gray-500">Loading...</p></div>
  if (error && !request) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-red-500">{error}</p></div>
  if (!request || !interview || !jd) return null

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

        {/* Error */}
        {error && <p className="text-red-500 text-sm mb-3">{error}</p>}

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

        {request.status === 'ACCEPTED' && (
          <div className="flex flex-wrap gap-3">
            {interview.meeting_link && (
              <a
                href={interview.meeting_link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700"
              >
                📹 Join Google Meet
              </a>
            )}
            {interview.google_calendar_link && (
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
        )}
      </div>
    </div>
  )
}
