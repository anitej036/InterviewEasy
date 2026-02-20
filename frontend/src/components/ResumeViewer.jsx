export default function ResumeViewer({ filePath, candidateName }) {
  if (!filePath) return <p className="text-gray-500 text-sm">No resume uploaded</p>

  const uploadPath = filePath.includes('uploads/') ? filePath.split('uploads/')[1] : filePath

  return (
    <a
      href={`/uploads/${uploadPath}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 text-sm font-medium"
    >
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
      {candidateName ? `${candidateName}'s Resume` : 'View Resume'}
    </a>
  )
}
