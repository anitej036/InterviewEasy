import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import { getJD } from '../../api/jds'
import { applyToJD, myApplications } from '../../api/applications'

export default function CandidateJobDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [jd, setJD] = useState(null)
  const [loading, setLoading] = useState(true)
  const [alreadyApplied, setAlreadyApplied] = useState(false)
  const [resume, setResume] = useState(null)
  const [applying, setApplying] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getJD(id), myApplications()])
      .then(([jdData, apps]) => {
        setJD(jdData)
        setAlreadyApplied(apps.some((a) => a.jd_id === id))
      })
      .catch(() => setError('Failed to load job details'))
      .finally(() => setLoading(false))
  }, [id])

  const handleApply = async (e) => {
    e.preventDefault()
    if (!resume) { setError('Please select a PDF resume'); return }
    setError('')
    setApplying(true)
    try {
      await applyToJD(id, resume)
      navigate('/candidate/applications')
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit application')
    } finally {
      setApplying(false)
    }
  }

  if (loading) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-gray-500">Loading...</p></div>
  if (error && !jd) return <div className="min-h-screen bg-gray-50"><Navbar /><p className="p-8 text-red-500">{error}</p></div>
  if (!jd) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <button onClick={() => navigate('/candidate/jobs')} className="text-gray-500 hover:text-gray-700 text-sm mb-4 block">
          ← Back to jobs
        </button>

        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{jd.title}</h1>

          <div className="flex flex-wrap gap-1 mb-4">
            {jd.skills_required.map((s) => (
              <span key={s} className="bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded">{s}</span>
            ))}
          </div>

          <div className="space-y-4 text-sm">
            <div>
              <h3 className="font-semibold text-gray-700 mb-1">Description</h3>
              <p className="text-gray-600 whitespace-pre-wrap">{jd.description}</p>
            </div>
            <div>
              <h3 className="font-semibold text-gray-700 mb-1">Requirements</h3>
              <p className="text-gray-600 whitespace-pre-wrap">{jd.requirements}</p>
            </div>
          </div>
        </div>

        {jd.status === 'CLOSED' ? (
          <div className="bg-gray-100 rounded-lg p-4 text-sm text-gray-600 text-center">
            This position is closed and no longer accepting applications.
          </div>
        ) : alreadyApplied ? (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-sm text-green-700 text-center">
            ✓ You have already applied to this position.{' '}
            <button onClick={() => navigate('/candidate/applications')} className="underline hover:no-underline">
              View your application
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="font-semibold text-gray-900 mb-4">Apply for this Position</h2>
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4 text-sm">{error}</div>
            )}
            <form onSubmit={handleApply}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Resume (PDF)</label>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => setResume(e.target.files[0])}
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={applying}
                className="w-full bg-blue-600 text-white py-2.5 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {applying ? 'Submitting...' : 'Submit Application'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
