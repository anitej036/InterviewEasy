import client from './client'

export const listJDs = () => client.get('/jds').then((r) => r.data)
export const getJD = (id) => client.get(`/jds/${id}`).then((r) => r.data)
export const createJD = (data) => client.post('/jds', data).then((r) => r.data)
export const updateJD = (id, data) => client.patch(`/jds/${id}`, data).then((r) => r.data)
export const getJDApplications = (id) => client.get(`/jds/${id}/applications`).then((r) => r.data)
