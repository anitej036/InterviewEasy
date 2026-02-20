import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'

import Login from './pages/Login'

import HRJDList from './pages/hr/JDList'
import HRJDCreate from './pages/hr/JDCreate'
import HRJDDetail from './pages/hr/JDDetail'
import HRApplicationDetail from './pages/hr/ApplicationDetail'
import HRInterviewList from './pages/hr/InterviewList'
import HRInterviewDetail from './pages/hr/InterviewDetail'

import EmployeeRequestInbox from './pages/employee/RequestInbox'
import EmployeeRequestDetail from './pages/employee/RequestDetail'
import EmployeeInterviewList from './pages/employee/InterviewList'
import EmployeeInterviewDetail from './pages/employee/InterviewDetail'

import CandidateJobList from './pages/candidate/JobList'
import CandidateJobDetail from './pages/candidate/JobDetail'
import CandidateApplicationList from './pages/candidate/ApplicationList'

function RoleRedirect() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'HR') return <Navigate to="/hr/jds" replace />
  if (user.role === 'EMPLOYEE') return <Navigate to="/employee/requests" replace />
  if (user.role === 'CANDIDATE') return <Navigate to="/candidate/jobs" replace />
  return <Navigate to="/login" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<RoleRedirect />} />

      <Route path="/hr/jds" element={<ProtectedRoute role="HR"><HRJDList /></ProtectedRoute>} />
      <Route path="/hr/jds/new" element={<ProtectedRoute role="HR"><HRJDCreate /></ProtectedRoute>} />
      <Route path="/hr/jds/:id" element={<ProtectedRoute role="HR"><HRJDDetail /></ProtectedRoute>} />
      <Route path="/hr/jds/:jdId/applications/:aid" element={<ProtectedRoute role="HR"><HRApplicationDetail /></ProtectedRoute>} />
      <Route path="/hr/interviews" element={<ProtectedRoute role="HR"><HRInterviewList /></ProtectedRoute>} />
      <Route path="/hr/interviews/:id" element={<ProtectedRoute role="HR"><HRInterviewDetail /></ProtectedRoute>} />

      <Route path="/employee/requests" element={<ProtectedRoute role="EMPLOYEE"><EmployeeRequestInbox /></ProtectedRoute>} />
      <Route path="/employee/requests/:id" element={<ProtectedRoute role="EMPLOYEE"><EmployeeRequestDetail /></ProtectedRoute>} />
      <Route path="/employee/interviews" element={<ProtectedRoute role="EMPLOYEE"><EmployeeInterviewList /></ProtectedRoute>} />
      <Route path="/employee/interviews/:id" element={<ProtectedRoute role="EMPLOYEE"><EmployeeInterviewDetail /></ProtectedRoute>} />

      <Route path="/candidate/jobs" element={<ProtectedRoute role="CANDIDATE"><CandidateJobList /></ProtectedRoute>} />
      <Route path="/candidate/jobs/:id" element={<ProtectedRoute role="CANDIDATE"><CandidateJobDetail /></ProtectedRoute>} />
      <Route path="/candidate/applications" element={<ProtectedRoute role="CANDIDATE"><CandidateApplicationList /></ProtectedRoute>} />
    </Routes>
  )
}
