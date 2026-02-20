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
  const [error, setError] = useState('')

  const refresh = async () => {
    try {
      const interviewData = await getInterview(id)
      setInterview(interviewData)
      const jdData = await getJD(interviewData.jd_id)
      setJD(jdData)
      if (interviewData.status === 'COMPLETED') {
        getFeedback(id).then(setFeedback).catch(() => {})
      }
    } catch {
      setError('Failed to load interview')
    }
  }

  useEffect(() => {
    const load = async () => {
      try {
        const interviewData = await getInterview(id)
        setInterview(interviewData)
        const jdData = await getJD(interviewData.jd_id)
        setJD(jdData)
        if (interviewData.status === 'COMPLETED') {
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

  if (loading) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-gray-500">Loading...</p></div>
  if (error) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-red-500">{error}</p></div>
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
          <div className="flex flex-wrap gap-3 mt-3">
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
                className="inline-flex items-center gap-2 text-sm text-blue-600 hover:underline"
              >
                📅 Add to Google Calendar
              </a>
            )}
          </div>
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
                onSubmitted={refresh}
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
