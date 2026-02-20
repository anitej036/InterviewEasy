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
