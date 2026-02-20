import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import { listInterviews } from '../../api/interviews'

export default function EmployeeInterviewList() {
  const [interviews, setInterviews] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    listInterviews()
      .then(setInterviews)
      .finally(() => setLoading(false))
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
