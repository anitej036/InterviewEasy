# Phase 3: Frontend Foundation — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Stand up the React + Vite frontend with routing, auth context, axios API client, shared components (Navbar, ProtectedRoute, StatusBadge, NotificationBell), and the Login page.

**Prerequisite:** Phase 2 complete. Backend running at `http://localhost:8000`.

**Architecture:** Single-page app with React Router v6. Auth state in Context API (JWT + user object). Axios instance with interceptor for auth header. Role-based ProtectedRoute wrapper. TailwindCSS for styling.

**Tech Stack:** React 18, Vite 5, React Router v6, Axios, TailwindCSS, @headlessui/react (for dropdowns)

---

## Folder Structure to Create

```
frontend/
  src/
    main.jsx
    App.jsx
    api/
      client.js
      auth.js
      jds.js
      applications.js
      interviews.js
      assignmentRequests.js
      feedback.js
      notifications.js
    context/
      AuthContext.jsx
    components/
      ProtectedRoute.jsx
      Navbar.jsx
      NotificationBell.jsx
      StatusBadge.jsx
      ResumeViewer.jsx
      FeedbackForm.jsx
      AvailabilityFilter.jsx
    pages/
      Login.jsx
      hr/
        JDList.jsx
        JDCreate.jsx
        JDDetail.jsx
        ApplicationDetail.jsx
        InterviewList.jsx
        InterviewDetail.jsx
      employee/
        RequestInbox.jsx
        RequestDetail.jsx
        InterviewList.jsx
        InterviewDetail.jsx
      candidate/
        JobList.jsx
        JobDetail.jsx
        ApplicationList.jsx
  index.html
  vite.config.js
  tailwind.config.js
  postcss.config.js
  package.json
```

---

### Task 1: Vite + React + Tailwind Setup

**Step 1: Scaffold Vite project**

```bash
cd /path/to/InterviewEasy   # repo root
npm create vite@latest frontend -- --template react
cd frontend
npm install
```

**Step 2: Install dependencies**

```bash
npm install react-router-dom axios @headlessui/react @heroicons/react
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

**Step 3: Configure tailwind.config.js**

```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {},
  },
  plugins: [],
}
```

**Step 4: Replace src/index.css with Tailwind directives**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

**Step 5: Update vite.config.js to proxy API calls**

```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
})
```

This means frontend calls `/api/v1/...` — no CORS issues in dev.

**Step 6: Verify setup**

```bash
npm run dev
```

Visit `http://localhost:5173` — should show the default Vite + React page.

**Step 7: Commit**

```bash
git add frontend/
git commit -m "feat: frontend Vite + React + Tailwind scaffold"
```

---

### Task 2: Axios API Client

**Files:**
- Create: `frontend/src/api/client.js`
- Create: `frontend/src/api/auth.js`
- Create: `frontend/src/api/jds.js`
- Create: `frontend/src/api/applications.js`
- Create: `frontend/src/api/interviews.js`
- Create: `frontend/src/api/assignmentRequests.js`
- Create: `frontend/src/api/feedback.js`
- Create: `frontend/src/api/notifications.js`

**Step 1: Create src/api/client.js**

```js
import axios from 'axios'

const client = axios.create({
  baseURL: '/api/v1',
})

// Attach token from localStorage to every request
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Redirect to login on 401
client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export default client
```

**Step 2: Create src/api/auth.js**

```js
import client from './client'

export const login = (email, password) =>
  client.post('/auth/login', { email, password }).then((r) => r.data)

export const me = () =>
  client.get('/auth/me').then((r) => r.data)
```

**Step 3: Create src/api/jds.js**

```js
import client from './client'

export const listJDs = () => client.get('/jds').then((r) => r.data)
export const getJD = (id) => client.get(`/jds/${id}`).then((r) => r.data)
export const createJD = (data) => client.post('/jds', data).then((r) => r.data)
export const updateJD = (id, data) => client.patch(`/jds/${id}`, data).then((r) => r.data)
export const getJDApplications = (id) => client.get(`/jds/${id}/applications`).then((r) => r.data)
```

**Step 4: Create src/api/applications.js**

```js
import client from './client'

export const applyToJD = (jdId, resumeFile) => {
  const form = new FormData()
  form.append('jd_id', jdId)
  form.append('resume', resumeFile)
  return client.post('/applications', form).then((r) => r.data)
}

export const myApplications = () =>
  client.get('/applications/mine').then((r) => r.data)

export const getApplication = (id) =>
  client.get(`/applications/${id}`).then((r) => r.data)

export const updateApplicationStatus = (id, status) =>
  client.patch(`/applications/${id}/status`, { status }).then((r) => r.data)
```

**Step 5: Create src/api/interviews.js**

```js
import client from './client'

export const listInterviews = () => client.get('/interviews').then((r) => r.data)
export const getInterview = (id) => client.get(`/interviews/${id}`).then((r) => r.data)
export const createInterview = (data) => client.post('/interviews', data).then((r) => r.data)
export const updateInterview = (id, data) => client.patch(`/interviews/${id}`, data).then((r) => r.data)
export const getAvailability = (interviewId) =>
  client.get(`/interviews/${interviewId}/availability`).then((r) => r.data)
export const sendAssignmentRequests = (interviewId, employeeIds) =>
  client.post(`/interviews/${interviewId}/assign`, { employee_ids: employeeIds }).then((r) => r.data)
```

**Step 6: Create src/api/assignmentRequests.js**

```js
import client from './client'

export const myRequests = () =>
  client.get('/assignment-requests/mine').then((r) => r.data)

export const respondToRequest = (requestId, action) =>
  client.patch(`/assignment-requests/${requestId}/respond`, { action }).then((r) => r.data)
```

**Step 7: Create src/api/feedback.js**

```js
import client from './client'

export const submitFeedback = (interviewId, data) =>
  client.post(`/interviews/${interviewId}/feedback`, data).then((r) => r.data)

export const getFeedback = (interviewId) =>
  client.get(`/interviews/${interviewId}/feedback`).then((r) => r.data)
```

**Step 8: Create src/api/notifications.js**

```js
import client from './client'

export const getNotifications = () =>
  client.get('/notifications').then((r) => r.data)

export const markRead = (id) =>
  client.patch(`/notifications/${id}/read`).then((r) => r.data)

export const markAllRead = () =>
  client.patch('/notifications/read-all').then((r) => r.data)
```

**Step 9: Commit**

```bash
git add frontend/src/api/
git commit -m "feat: axios API client with auth interceptor and all resource modules"
```

---

### Task 3: Auth Context

**Files:**
- Create: `frontend/src/context/AuthContext.jsx`

**Step 1: Create src/context/AuthContext.jsx**

```jsx
import { createContext, useContext, useState, useEffect } from 'react'
import { login as apiLogin } from '../api/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user'))
    } catch {
      return null
    }
  })

  const login = async (email, password) => {
    const data = await apiLogin(email, password)
    localStorage.setItem('token', data.token)
    localStorage.setItem('user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
```

**Step 2: Commit**

```bash
git add frontend/src/context/
git commit -m "feat: auth context with login/logout and localStorage persistence"
```

---

### Task 4: App Router Setup

**Files:**
- Modify: `frontend/src/main.jsx`
- Modify: `frontend/src/App.jsx`
- Create: `frontend/src/components/ProtectedRoute.jsx`

**Step 1: Update src/main.jsx**

```jsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
)
```

**Step 2: Create src/components/ProtectedRoute.jsx**

```jsx
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({ children, role }) {
  const { user } = useAuth()

  if (!user) return <Navigate to="/login" replace />
  if (role && user.role !== role) return <Navigate to="/login" replace />

  return children
}
```

**Step 3: Create src/App.jsx with all routes**

```jsx
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'

// Auth
import Login from './pages/Login'

// HR pages
import HRJDList from './pages/hr/JDList'
import HRJDCreate from './pages/hr/JDCreate'
import HRJDDetail from './pages/hr/JDDetail'
import HRApplicationDetail from './pages/hr/ApplicationDetail'
import HRInterviewList from './pages/hr/InterviewList'
import HRInterviewDetail from './pages/hr/InterviewDetail'

// Employee pages
import EmployeeRequestInbox from './pages/employee/RequestInbox'
import EmployeeRequestDetail from './pages/employee/RequestDetail'
import EmployeeInterviewList from './pages/employee/InterviewList'
import EmployeeInterviewDetail from './pages/employee/InterviewDetail'

// Candidate pages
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

      {/* HR routes */}
      <Route path="/hr/jds" element={<ProtectedRoute role="HR"><HRJDList /></ProtectedRoute>} />
      <Route path="/hr/jds/new" element={<ProtectedRoute role="HR"><HRJDCreate /></ProtectedRoute>} />
      <Route path="/hr/jds/:id" element={<ProtectedRoute role="HR"><HRJDDetail /></ProtectedRoute>} />
      <Route path="/hr/jds/:jdId/applications/:aid" element={<ProtectedRoute role="HR"><HRApplicationDetail /></ProtectedRoute>} />
      <Route path="/hr/interviews" element={<ProtectedRoute role="HR"><HRInterviewList /></ProtectedRoute>} />
      <Route path="/hr/interviews/:id" element={<ProtectedRoute role="HR"><HRInterviewDetail /></ProtectedRoute>} />

      {/* Employee routes */}
      <Route path="/employee/requests" element={<ProtectedRoute role="EMPLOYEE"><EmployeeRequestInbox /></ProtectedRoute>} />
      <Route path="/employee/requests/:id" element={<ProtectedRoute role="EMPLOYEE"><EmployeeRequestDetail /></ProtectedRoute>} />
      <Route path="/employee/interviews" element={<ProtectedRoute role="EMPLOYEE"><EmployeeInterviewList /></ProtectedRoute>} />
      <Route path="/employee/interviews/:id" element={<ProtectedRoute role="EMPLOYEE"><EmployeeInterviewDetail /></ProtectedRoute>} />

      {/* Candidate routes */}
      <Route path="/candidate/jobs" element={<ProtectedRoute role="CANDIDATE"><CandidateJobList /></ProtectedRoute>} />
      <Route path="/candidate/jobs/:id" element={<ProtectedRoute role="CANDIDATE"><CandidateJobDetail /></ProtectedRoute>} />
      <Route path="/candidate/applications" element={<ProtectedRoute role="CANDIDATE"><CandidateApplicationList /></ProtectedRoute>} />
    </Routes>
  )
}
```

**Step 4: Create all page stub files** so the app compiles.

Each page stub follows this pattern:
```jsx
// pages/hr/JDList.jsx
export default function HRJDList() {
  return <div className="p-8"><h1 className="text-2xl font-bold">HR - JD List</h1></div>
}
```

Create stubs for all 13 page files listed in App.jsx. Name and content match the pattern above.

**Step 5: Verify app compiles and routing works**

```bash
npm run dev
```

- Visit `/login` — see "Login" stub page
- Visit `/hr/jds` without login — redirects to `/login` ✓
- Visit `http://localhost:5173/` — redirects to `/login` (no user) ✓

**Step 6: Commit**

```bash
git add frontend/src/
git commit -m "feat: React Router setup with protected routes and role-based redirects"
```

---

### Task 5: Login Page

**Files:**
- Modify: `frontend/src/pages/Login.jsx`

**Step 1: Implement Login.jsx**

```jsx
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const user = await login(email, password)
      if (user.role === 'HR') navigate('/hr/jds')
      else if (user.role === 'EMPLOYEE') navigate('/employee/requests')
      else navigate('/candidate/jobs')
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">InterviewEasy</h1>
        <p className="text-gray-500 mb-8">Sign in to your account</p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="hr@company.com"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2 rounded-md font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 text-xs text-gray-400 border-t pt-4">
          <p className="font-medium mb-1">Demo accounts:</p>
          <p>hr@company.com / password</p>
          <p>employee@company.com / password</p>
          <p>candidate@company.com / password</p>
        </div>
      </div>
    </div>
  )
}
```

**Step 2: Test login manually**

1. Visit `http://localhost:5173/login`
2. Enter `hr@company.com` / `password` → should redirect to `/hr/jds` (stub page)
3. Enter wrong credentials → should show error message
4. Refresh at `/hr/jds` → should stay (token in localStorage)
5. Clear localStorage → should redirect to `/login`

**Step 3: Commit**

```bash
git add frontend/src/pages/Login.jsx
git commit -m "feat: login page with role-based redirect"
```

---

### Task 6: Shared Components

**Files:**
- Create: `frontend/src/components/Navbar.jsx`
- Create: `frontend/src/components/NotificationBell.jsx`
- Create: `frontend/src/components/StatusBadge.jsx`
- Create: `frontend/src/components/ResumeViewer.jsx`

**Step 1: Create src/components/StatusBadge.jsx**

```jsx
const STATUS_STYLES = {
  // Application statuses
  APPLIED:              'bg-blue-100 text-blue-700',
  SCREENING:            'bg-yellow-100 text-yellow-700',
  INTERVIEW_SCHEDULED:  'bg-purple-100 text-purple-700',
  INTERVIEWED:          'bg-indigo-100 text-indigo-700',
  OFFERED:              'bg-green-100 text-green-700',
  REJECTED:             'bg-red-100 text-red-700',
  // Interview statuses
  PENDING_ASSIGNMENT:   'bg-orange-100 text-orange-700',
  SCHEDULED:            'bg-blue-100 text-blue-700',
  COMPLETED:            'bg-green-100 text-green-700',
  CANCELLED:            'bg-gray-100 text-gray-600',
  // Request statuses
  PENDING:              'bg-yellow-100 text-yellow-700',
  ACCEPTED:             'bg-green-100 text-green-700',
  DECLINED:             'bg-red-100 text-red-700',
  // JD statuses
  OPEN:                 'bg-green-100 text-green-700',
  CLOSED:               'bg-gray-100 text-gray-600',
}

export default function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-gray-100 text-gray-600'
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${style}`}>
      {status.replace(/_/g, ' ')}
    </span>
  )
}
```

**Step 2: Create src/components/NotificationBell.jsx**

```jsx
import { useState, useEffect } from 'react'
import { BellIcon } from '@heroicons/react/24/outline'
import { getNotifications, markAllRead } from '../api/notifications'

export default function NotificationBell() {
  const [notifications, setNotifications] = useState([])
  const [open, setOpen] = useState(false)

  const fetchNotifications = async () => {
    try {
      const data = await getNotifications()
      setNotifications(data)
    } catch {}
  }

  useEffect(() => {
    fetchNotifications()
    // Poll every 30 seconds
    const interval = setInterval(fetchNotifications, 30000)
    return () => clearInterval(interval)
  }, [])

  const unreadCount = notifications.filter((n) => !n.is_read).length

  const handleMarkAllRead = async () => {
    await markAllRead()
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-full hover:bg-gray-100"
      >
        <BellIcon className="h-6 w-6 text-gray-600" />
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 h-4 w-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
          <div className="flex items-center justify-between px-4 py-3 border-b">
            <h3 className="font-semibold text-gray-900">Notifications</h3>
            {unreadCount > 0 && (
              <button onClick={handleMarkAllRead} className="text-xs text-blue-600 hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-64 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="text-sm text-gray-500 p-4 text-center">No notifications</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-3 border-b last:border-0 ${!n.is_read ? 'bg-blue-50' : ''}`}
                >
                  <p className="text-sm font-medium text-gray-900">{n.title}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{n.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
```

**Step 3: Create src/components/Navbar.jsx**

```jsx
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import NotificationBell from './NotificationBell'

const NAV_LINKS = {
  HR: [
    { to: '/hr/jds', label: 'Job Descriptions' },
    { to: '/hr/interviews', label: 'Interviews' },
  ],
  EMPLOYEE: [
    { to: '/employee/requests', label: 'Assignment Requests' },
    { to: '/employee/interviews', label: 'My Interviews' },
  ],
  CANDIDATE: [
    { to: '/candidate/jobs', label: 'Open Jobs' },
    { to: '/candidate/applications', label: 'My Applications' },
  ],
}

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  if (!user) return null

  const links = NAV_LINKS[user.role] || []

  return (
    <nav className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-6">
        <Link to="/" className="text-lg font-bold text-blue-600">InterviewEasy</Link>
        {links.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            className="text-sm text-gray-600 hover:text-gray-900 font-medium"
          >
            {link.label}
          </Link>
        ))}
      </div>
      <div className="flex items-center gap-3">
        {(user.role === 'HR' || user.role === 'EMPLOYEE') && <NotificationBell />}
        <span className="text-sm text-gray-500">{user.name}</span>
        <button
          onClick={handleLogout}
          className="text-sm text-red-500 hover:text-red-700 font-medium"
        >
          Logout
        </button>
      </div>
    </nav>
  )
}
```

**Step 4: Create src/components/ResumeViewer.jsx**

```jsx
export default function ResumeViewer({ filePath, candidateName }) {
  if (!filePath) return <p className="text-gray-500 text-sm">No resume uploaded</p>

  // Backend serves files — link to the raw file path
  const filename = filePath.split('/').pop()

  return (
    <a
      href={`/uploads/${filePath.split('uploads/')[1]}`}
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
```

**Note:** For ResumeViewer to work, FastAPI must serve the `uploads/` directory as static files. Add this to `app/main.py` in the backend:

```python
from fastapi.staticfiles import StaticFiles
import os

# After creating the app:
uploads_dir = os.path.abspath(settings.upload_dir)
os.makedirs(uploads_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")
```

**Step 5: Update stub pages to use Navbar**

Update each stub page to include the Navbar. Example:

```jsx
// pages/hr/JDList.jsx
import Navbar from '../../components/Navbar'

export default function HRJDList() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-5xl mx-auto p-8">
        <h1 className="text-2xl font-bold text-gray-900">Job Descriptions</h1>
      </div>
    </div>
  )
}
```

Apply this pattern to all 12 other page stubs.

**Step 6: Verify manually**

1. Login as HR → see Navbar with "Job Descriptions" and "Interviews" links, notification bell
2. Login as Employee → see Navbar with "Assignment Requests" and "My Interviews"
3. Login as Candidate → see Navbar with "Open Jobs" and "My Applications" (no notification bell)
4. Logout → redirects to `/login`

**Step 7: Commit**

```bash
git add frontend/src/
git commit -m "feat: Navbar, NotificationBell, StatusBadge, ResumeViewer shared components"
git push
```

---

## Phase 3 Complete

At the end of this phase you have:
- React + Vite + Tailwind running at `http://localhost:5173`
- API client with auth interceptor and auto-logout on 401
- Auth context with JWT persistence across page refreshes
- Protected routes with role enforcement
- Login page with demo account hints and error handling
- Navbar with role-specific links and notification bell
- StatusBadge, ResumeViewer shared components
- All 13 page routes rendering stubs (app compiles with no errors)
- Notification bell polling every 30 seconds

**Next:** `2026-02-18-plan-phase4-frontend-hr.md`
