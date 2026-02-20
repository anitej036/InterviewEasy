import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import StatusBadge from '../../components/StatusBadge'
import { getJD, updateJD, getJDApplications } from '../../api/jds'

export default function HRJDDetail() {
  const { id } = useParams()
  const [jd, setJD] = useState(null)
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    Promise.all([getJD(id), getJDApplications(id)])
      .then(([jdData, apps]) => {
        setJD(jdData)
        setApplications(apps)
      })
      .catch(() => setError('Failed to load JD'))
      .finally(() => setLoading(false))
  }, [id])

  const handleClose = async () => {
    if (!window.confirm('Close this JD? It will no longer accept applications.')) return
    setClosing(true)
    try {
      const updated = await updateJD(id, { status: 'CLOSED' })
      setJD(updated)
    } catch {
      setError('Failed to close JD')
    } finally {
      setClosing(false)
    }
  }

  if (loading) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-gray-500">Loading...</p></div>
  if (error) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-red-500">{error}</p></div>

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-5xl mx-auto p-8">
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-2xl font-bold text-gray-900">{jd.title}</h1>
              <StatusBadge status={jd.status} />
            </div>
            <p className="text-sm text-gray-500">
              Created {new Date(jd.created_at).toLocaleDateString()}
            </p>
          </div>
          {jd.status === 'OPEN' && (
            <button
              onClick={handleClose}
              disabled={closing}
              className="text-sm text-red-600 border border-red-200 px-4 py-2 rounded-md hover:bg-red-50 disabled:opacity-50"
            >
              Close JD
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-1 space-y-4">
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-700 mb-2 text-sm uppercase tracking-wide">Description</h3>
              <p className="text-sm text-gray-600 whitespace-pre-wrap">{jd.description}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-700 mb-2 text-sm uppercase tracking-wide">Requirements</h3>
              <p className="text-sm text-gray-600 whitespace-pre-wrap">{jd.requirements}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-700 mb-2 text-sm uppercase tracking-wide">Skills</h3>
              <div className="flex flex-wrap gap-1">
                {jd.skills_required.map((s) => (
                  <span key={s} className="bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded">{s}</span>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <h3 className="font-semibold text-gray-700 mb-2 text-sm uppercase tracking-wide">Eval Criteria</h3>
              <div className="space-y-2">
                {jd.evaluation_criteria.map((c, i) => (
                  <div key={i} className="text-sm">
                    <span className="font-medium text-gray-800">{c.name}</span>
                    <span className="text-gray-500 ml-1">(/{c.max_score})</span>
                    {c.description && <p className="text-gray-500 text-xs mt-0.5">{c.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="col-span-2">
            <div className="bg-white rounded-lg border border-gray-200">
              <div className="px-4 py-3 border-b flex items-center justify-between">
                <h3 className="font-semibold text-gray-900">Applications ({applications.length})</h3>
              </div>
              {applications.length === 0 ? (
                <p className="p-8 text-center text-gray-500 text-sm">No applications yet.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-2 text-left">Candidate ID</th>
                      <th className="px-4 py-2 text-left">Status</th>
                      <th className="px-4 py-2 text-left">Applied</th>
                      <th className="px-4 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {applications.map((app) => (
                      <tr key={app.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono text-xs text-gray-600">
                          {app.candidate_id.slice(0, 8)}...
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={app.status} /></td>
                        <td className="px-4 py-3 text-gray-500">
                          {new Date(app.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            to={`/hr/jds/${id}/applications/${app.id}`}
                            className="text-blue-600 hover:underline text-xs"
                          >
                            View →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
