import { useState, useEffect } from 'react'
import { getAvailability, sendAssignmentRequests } from '../api/interviews'

export default function AvailabilityFilter({ interviewId, onAssigned }) {
  const [employees, setEmployees] = useState([])
  const [selected, setSelected] = useState([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getAvailability(interviewId)
      .then(setEmployees)
      .catch(() => setError('Failed to load availability'))
      .finally(() => setLoading(false))
  }, [interviewId])

  const toggle = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    )
  }

  const handleSend = async () => {
    if (selected.length === 0) return
    setSending(true)
    try {
      await sendAssignmentRequests(interviewId, selected)
      onAssigned()
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to send requests')
    } finally {
      setSending(false)
    }
  }

  if (loading) return <p className="text-sm text-gray-500">Checking availability...</p>
  if (error) return <p className="text-sm text-red-500">{error}</p>

  return (
    <div>
      <p className="text-sm text-gray-600 mb-3">
        Select employees to send assignment requests. Green = available for this time slot.
      </p>
      <div className="space-y-2 mb-4">
        {employees.map((emp) => (
          <label key={emp.id} className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer ${
            emp.is_available ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50 opacity-60'
          }`}>
            <input
              type="checkbox"
              checked={selected.includes(emp.id)}
              onChange={() => emp.is_available && toggle(emp.id)}
              disabled={!emp.is_available}
              className="rounded"
            />
            <div>
              <p className="text-sm font-medium text-gray-900">{emp.name}</p>
              <p className="text-xs text-gray-500">{emp.email}</p>
            </div>
            <span className={`ml-auto text-xs font-medium ${emp.is_available ? 'text-green-600' : 'text-gray-400'}`}>
              {emp.is_available ? 'Available' : 'Busy'}
            </span>
          </label>
        ))}
      </div>
      <button
        onClick={handleSend}
        disabled={selected.length === 0 || sending}
        className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
      >
        {sending ? 'Sending...' : `Send Request to ${selected.length} employee${selected.length !== 1 ? 's' : ''}`}
      </button>
    </div>
  )
}
