const STATUS_STYLES = {
  APPLIED:              'bg-blue-100 text-blue-700',
  SCREENING:            'bg-yellow-100 text-yellow-700',
  INTERVIEW_SCHEDULED:  'bg-purple-100 text-purple-700',
  INTERVIEWED:          'bg-indigo-100 text-indigo-700',
  OFFERED:              'bg-green-100 text-green-700',
  REJECTED:             'bg-red-100 text-red-700',
  PENDING_ASSIGNMENT:   'bg-orange-100 text-orange-700',
  SCHEDULED:            'bg-blue-100 text-blue-700',
  COMPLETED:            'bg-green-100 text-green-700',
  CANCELLED:            'bg-gray-100 text-gray-600',
  PENDING:              'bg-yellow-100 text-yellow-700',
  ACCEPTED:             'bg-green-100 text-green-700',
  DECLINED:             'bg-red-100 text-red-700',
  OPEN:                 'bg-green-100 text-green-700',
  CLOSED:               'bg-gray-100 text-gray-600',
  HIRE:                 'bg-green-100 text-green-700',
  REJECT:               'bg-red-100 text-red-700',
  MAYBE:                'bg-yellow-100 text-yellow-700',
}

export default function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-gray-100 text-gray-600'
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${style}`}>
      {status.replace(/_/g, ' ')}
    </span>
  )
}
