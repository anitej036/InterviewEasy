import { useState } from 'react'
import { submitFeedback } from '../api/feedback'

export default function FeedbackForm({ interviewId, evaluationCriteria, onSubmitted }) {
  const [scores, setScores] = useState(
    evaluationCriteria.map((c) => ({ criteria_name: c.name, score: 0, comment: '' }))
  )
  const [recommendation, setRecommendation] = useState('MAYBE')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const updateScore = (index, field, value) => {
    setScores((prev) => prev.map((s, i) => (i === index ? { ...s, [field]: value } : s)))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await submitFeedback(interviewId, {
        scores: scores.map((s) => ({ ...s, score: Number(s.score) })),
        overall_recommendation: recommendation,
      })
      onSubmitted()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit feedback')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded text-sm">{error}</div>
      )}

      {evaluationCriteria.map((criterion, i) => (
        <div key={i} className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-start justify-between mb-2">
            <div>
              <p className="text-sm font-semibold text-gray-800">{criterion.name}</p>
              {criterion.description && (
                <p className="text-xs text-gray-500 mt-0.5">{criterion.description}</p>
              )}
            </div>
            <div className="flex items-center gap-1 ml-4">
              <input
                type="number"
                min={0}
                max={criterion.max_score}
                value={scores[i].score}
                onChange={(e) => updateScore(i, 'score', e.target.value)}
                className="w-16 border border-gray-300 rounded px-2 py-1 text-sm text-center font-bold"
                required
              />
              <span className="text-xs text-gray-500">/ {criterion.max_score}</span>
            </div>
          </div>
          <textarea
            placeholder="Comments (optional)"
            value={scores[i].comment}
            onChange={(e) => updateScore(i, 'comment', e.target.value)}
            rows={2}
            className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm"
          />
        </div>
      ))}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Overall Recommendation</label>
        <div className="flex gap-3">
          {['HIRE', 'MAYBE', 'REJECT'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRecommendation(r)}
              className={`px-4 py-2 rounded-md text-sm font-medium border transition-colors ${
                recommendation === r
                  ? r === 'HIRE' ? 'bg-green-600 text-white border-green-600'
                    : r === 'REJECT' ? 'bg-red-600 text-white border-red-600'
                    : 'bg-yellow-500 text-white border-yellow-500'
                  : 'border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="bg-blue-600 text-white px-6 py-2.5 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50 w-full"
      >
        {submitting ? 'Submitting...' : 'Submit Feedback'}
      </button>
    </form>
  )
}
