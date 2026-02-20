import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import { listInterviews } from '../../api/interviews'

export default function HRInterviewList() {
  const [interviews, setInterviews] = useState([])
  const [filter, setFilter] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    listInterviews()
      .then(setInterviews)
      .catch(() => setError('Failed to load interviews'))
      .finally(() => setLoading(false))
  }, [])

  const filtered = filter === 'ALL' ? interviews : interviews.filter((i) => i.status === filter)

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-5xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">All Interviews</h1>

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
        {error && <p className="text-red-500">{error}</p>}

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
