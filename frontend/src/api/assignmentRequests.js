import client from './client'

export const myRequests = () =>
  client.get('/assignment-requests/mine').then((r) => r.data)

export const respondToRequest = (requestId, action) =>
  client.patch(`/assignment-requests/${requestId}/respond`, { action }).then((r) => r.data)
