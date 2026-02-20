import client from './client'

export const listInterviews = () => client.get('/interviews').then((r) => r.data)
export const getInterview = (id) => client.get(`/interviews/${id}`).then((r) => r.data)
export const createInterview = (data) => client.post('/interviews', data).then((r) => r.data)
export const updateInterview = (id, data) => client.patch(`/interviews/${id}`, data).then((r) => r.data)
export const getAvailability = (interviewId) =>
  client.get(`/interviews/${interviewId}/availability`).then((r) => r.data)
export const sendAssignmentRequests = (interviewId, employeeIds) =>
  client.post(`/interviews/${interviewId}/assign`, { employee_ids: employeeIds }).then((r) => r.data)
