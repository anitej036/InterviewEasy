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
  const [showScheduleForm, setShowScheduleForm] = useState(false)
  const [scheduleForm, setScheduleForm] = useState({
    scheduled_at: '',
    duration_minutes: 60,
    hr_notes: '',
    meeting_link: '',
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
      const interview = await createInterview({
        application_id: aid,
        scheduled_at: new Date(scheduleForm.scheduled_at).toISOString(),
        duration_minutes: Number(scheduleForm.duration_minutes),
        hr_notes: scheduleForm.hr_notes || null,
        meeting_link: scheduleForm.meeting_link || null,
      })
      navigate(`/hr/interviews/${interview.id}`)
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
                  {error && (
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-3 text-sm">
                      {error}
                    </div>
                  )}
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
                  <div className="bg-blue-50 border border-blue-100 rounded p-2 text-xs text-blue-700">
                    A video meeting link will be auto-generated and shared with the employee and candidate.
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
