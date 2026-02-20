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
  const [error, setError] = useState('')
  const [showAssign, setShowAssign] = useState(false)
  const [markingComplete, setMarkingComplete] = useState(false)

  const refreshInterview = async () => {
    try {
      const data = await getInterview(id)
      setInterview(data)
      if (data.status === 'COMPLETED') {
        getFeedback(id).then(setFeedback).catch(() => {})
      }
    } catch {
      setError('Failed to reload interview')
    }
  }

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getInterview(id)
        setInterview(data)
        if (data.status === 'COMPLETED') {
          getFeedback(id).then(setFeedback).catch(() => {})
        }
      } catch {
        setError('Failed to load interview')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  const handleMarkComplete = async () => {
    if (!window.confirm('Mark this interview as completed?')) return
    setMarkingComplete(true)
    try {
      const updated = await updateInterview(id, { status: 'COMPLETED' })
      setInterview(updated)
      getFeedback(id).then(setFeedback).catch(() => {})
    } catch {
      setError('Failed to mark interview as completed')
    } finally {
      setMarkingComplete(false)
    }
  }

  if (loading) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-gray-500">Loading...</p></div>
  if (error) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-red-500">{error}</p></div>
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
          {interview.meeting_link && (
            <div>
              <p className="text-xs text-gray-500 uppercase mb-1">Meeting Link</p>
              <a
                href={interview.meeting_link}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-blue-600 hover:underline break-all"
              >
                {interview.meeting_link}
              </a>
            </div>
          )}
          {interview.hr_notes && (
            <div>
              <p className="text-xs text-gray-500 uppercase mb-1">HR Notes</p>
              <p className="text-sm text-gray-700 bg-yellow-50 border border-yellow-100 rounded p-2">
                {interview.hr_notes}
              </p>
            </div>
          )}
        </div>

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
                    refreshInterview()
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
