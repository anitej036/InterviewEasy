import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import { myApplications } from '../../api/applications'
import { getJD } from '../../api/jds'
import { listInterviews } from '../../api/interviews'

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
  const [interviewMap, setInterviewMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([myApplications(), listInterviews()])
      .then(async ([apps, interviews]) => {
        setApplications(apps)
        const jdIds = [...new Set(apps.map((a) => a.jd_id))]
        const jds = await Promise.all(jdIds.map((jdId) => getJD(jdId)))
        const jdMapData = {}
        jds.forEach((jd) => { jdMapData[jd.id] = jd })
        setJDMap(jdMapData)
        const ivMap = {}
        interviews.forEach((iv) => { ivMap[iv.application_id] = iv })
        setInterviewMap(ivMap)
      })
      .catch(() => setError('Failed to load applications'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">My Applications</h1>
        {loading && <p className="text-gray-500">Loading...</p>}
        {error && <p className="text-red-500">{error}</p>}
        <div className="space-y-4">
          {applications.map((app) => {
            const jd = jdMap[app.jd_id]
            const interview = interviewMap[app.id]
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
                {interview && (interview.meeting_link || interview.google_calendar_link || interview.scheduled_at) && (
                  <div className="mt-3 pt-3 border-t border-gray-100 space-y-1">
                    {interview.scheduled_at && (
                      <p className="text-xs text-gray-500">
                        <span className="uppercase tracking-wide">Scheduled:</span>{' '}
                        {new Date(interview.scheduled_at).toLocaleString()}
                      </p>
                    )}
                    {interview.meeting_link && (
                      <p className="text-xs">
                        <span className="text-gray-500 uppercase tracking-wide">Meeting Link: </span>
                        <a
                          href={interview.meeting_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline break-all"
                        >
                          {interview.meeting_link}
                        </a>
                      </p>
                    )}
                    {interview.google_calendar_link && (
                      <p className="text-xs">
                        <a
                          href={interview.google_calendar_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          + Add to Google Calendar
                        </a>
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
          {!loading && applications.length === 0 && (
            <p className="text-gray-500 text-sm text-center mt-12">
              No applications yet.{' '}
              <Link to="/candidate/jobs" className="text-blue-600 hover:underline">Browse open positions</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
