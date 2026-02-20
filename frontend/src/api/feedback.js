import client from './client'

export const submitFeedback = (interviewId, data) =>
  client.post(`/interviews/${interviewId}/feedback`, data).then((r) => r.data)

export const getFeedback = (interviewId) =>
  client.get(`/interviews/${interviewId}/feedback`).then((r) => r.data)
