import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Navbar from '../../components/Navbar'
import { createJD } from '../../api/jds'

function CriteriaBuilder({ criteria, onChange }) {
  const add = () =>
    onChange([...criteria, { name: '', description: '', max_score: 10 }])

  const update = (index, field, value) => {
    const updated = criteria.map((c, i) =>
      i === index ? { ...c, [field]: field === 'max_score' ? Number(value) : value } : c
    )
    onChange(updated)
  }

  const remove = (index) => onChange(criteria.filter((_, i) => i !== index))

  return (
    <div>
      <div className="space-y-3">
        {criteria.map((c, i) => (
          <div key={i} className="flex gap-2 items-start bg-gray-50 p-3 rounded-md">
            <div className="flex-1 grid grid-cols-3 gap-2">
              <input
                placeholder="Criterion name (e.g. Technical Depth)"
                value={c.name}
                onChange={(e) => update(i, 'name', e.target.value)}
                className="border border-gray-300 rounded px-2 py-1.5 text-sm col-span-1"
                required
              />
              <input
                placeholder="Description"
                value={c.description}
                onChange={(e) => update(i, 'description', e.target.value)}
                className="border border-gray-300 rounded px-2 py-1.5 text-sm col-span-1"
              />
              <input
                type="number"
                min={1}
                max={100}
                placeholder="Max score"
                value={c.max_score}
                onChange={(e) => update(i, 'max_score', e.target.value)}
                className="border border-gray-300 rounded px-2 py-1.5 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => remove(i)}
              className="text-red-400 hover:text-red-600 text-sm mt-1.5"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={add}
        className="mt-3 text-sm text-blue-600 hover:underline"
      >
        + Add criterion
      </button>
    </div>
  )
}

export default function HRJDCreate() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    title: '',
    description: '',
    requirements: '',
    skills_required: '',
    evaluation_criteria: [{ name: 'Technical Depth', description: 'System design and coding ability', max_score: 10 }],
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.evaluation_criteria.length === 0) {
      setError('Add at least one evaluation criterion')
      return
    }
    setLoading(true)
    try {
      const jd = await createJD({
        ...form,
        skills_required: form.skills_required.split(',').map((s) => s.trim()).filter(Boolean),
      })
      navigate(`/hr/jds/${jd.id}`)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create JD')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-3xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Create Job Description</h1>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Job Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="e.g. Senior Backend Engineer"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={4}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Requirements</label>
            <textarea
              value={form.requirements}
              onChange={(e) => setForm({ ...form, requirements: e.target.value })}
              rows={3}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="5+ years Python, experience with distributed systems..."
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Skills Required <span className="text-gray-400 font-normal">(comma-separated)</span>
            </label>
            <input
              value={form.skills_required}
              onChange={(e) => setForm({ ...form, skills_required: e.target.value })}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Python, FastAPI, PostgreSQL, Docker"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Evaluation Criteria</label>
            <p className="text-xs text-gray-500 mb-2">
              These criteria will be shown to the interviewer during feedback submission.
            </p>
            <CriteriaBuilder
              criteria={form.evaluation_criteria}
              onChange={(c) => setForm({ ...form, evaluation_criteria: c })}
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600 text-white px-6 py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create JD'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/hr/jds')}
              className="text-gray-600 px-6 py-2 rounded-md text-sm font-medium hover:bg-gray-100"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
