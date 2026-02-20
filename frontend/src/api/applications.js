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
