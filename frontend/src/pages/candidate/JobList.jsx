import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import { listJDs } from '../../api/jds'

export default function CandidateJobList() {
  const [jds, setJDs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    listJDs()
      .then(setJDs)
      .catch(() => setError('Failed to load open positions'))
      .finally(() => setLoading(false))
  }, [])

  const openJDs = jds.filter((jd) => jd.status === 'OPEN')

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Open Positions</h1>
        {loading && <p className="text-gray-500">Loading...</p>}
        {error && <p className="text-red-500">{error}</p>}
        <div className="space-y-3">
          {openJDs.map((jd) => (
            <Link
              key={jd.id}
              to={`/candidate/jobs/${jd.id}`}
              className="block bg-white rounded-lg border border-gray-200 p-5 hover:border-blue-300 hover:shadow-sm transition-all"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-semibold text-gray-900 text-lg">{jd.title}</h2>
                  <p className="text-sm text-gray-500 mt-1 line-clamp-2">{jd.description}</p>
                  <div className="flex flex-wrap gap-1 mt-3">
                    {jd.skills_required.map((s) => (
                      <span key={s} className="bg-blue-50 text-blue-700 text-xs px-2 py-0.5 rounded">{s}</span>
                    ))}
                  </div>
                </div>
                <span className="text-blue-600 text-sm font-medium ml-4 whitespace-nowrap">Apply →</span>
              </div>
            </Link>
          ))}
          {!loading && openJDs.length === 0 && (
            <p className="text-gray-500 text-sm text-center mt-12">No open positions at the moment.</p>
          )}
        </div>
      </div>
    </div>
  )
}
