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
