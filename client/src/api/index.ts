import { api } from './axios'

export const resumeApi = {
  getTemplates: () => api.get('/templates').then(r => r.data),
  
  analyzeUpload: (file: File) => {
    const formData = new FormData()
    formData.append('resumeFile', file)
    return api.post('/resume/analyze-upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data)
  },

  create: (data: object) => api.post('/resume', data).then(r => r.data),
  get: (id: string) => api.get(`/resume/${id}`).then(r => r.data),
  update: (id: string, data: object) => api.patch(`/resume/${id}`, data).then(r => r.data),
  export: (id: string) => api.post(`/resume/${id}/export`).then(r => r.data),
  share: (id: string) => api.post(`/resume/${id}/share`).then(r => r.data),
  getShared: (token: string) => api.get(`/resume/share/${token}`).then(r => r.data),
  delete: (id: string) => api.delete(`/resume/${id}`).then(r => r.data),
  getATSScore: (id: string) => api.get(`/resume/${id}/ats`).then(r => r.data),
  // Score ATS from raw form data (used on template picker, before creating a resume record)
  scoreATS: (_id: string, formData: object) => api.post('/resume/ats-check', { formData }).then(r => r.data),
  chat: (id: string, message: string, history?: {role: string, text: string}[]) => api.post(`/resume/${id}/chat`, { message, history }).then(r => r.data),

  // ── Custom Template Feature ───────────────────────────────────────
  analyzeCustomTemplate: (file: File) => {
    const fd = new FormData()
    fd.append('templateFile', file)
    return api.post('/resume/custom-template/analyze', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data)
  },
  customTemplateChat: (payload: { message: string; fields: unknown[]; answers: Record<string, string>; history: {role: string; text: string}[] }) =>
    api.post('/resume/custom-template/chat', payload).then(r => r.data),
  exportCustomTemplate: (payload: { htmlTemplate: string; fields: unknown[]; answers: Record<string, string> }) =>
    api.post('/resume/custom-template/export', payload, { responseType: 'blob' }).then(r => r.data),
}

export const reviewApi = {
  submit: (data: { file: File; title: string; notes?: string; focusAreas?: string[] }) => {
    const formData = new FormData()
    formData.append('zipFile', data.file)
    formData.append('title', data.title)
    if (data.notes) formData.append('notes', data.notes)
    formData.append('focusAreas', JSON.stringify(data.focusAreas || []))
    return api.post('/review/submit', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then(r => r.data)
  },

  get: (id: string) => api.get(`/review/${id}`).then(r => r.data),
  getStatus: (id: string) => api.get(`/review/${id}/status`).then(r => r.data),
  list: (params?: object) => api.get('/reviews', { params }).then(r => r.data),
  toggleFinding: (id: string) => api.patch(`/finding/${id}/toggle-fixed`).then(r => r.data),
  delete: (id: string) => api.delete(`/review/${id}`).then(r => r.data),
  exportPdf: (id: string) => api.post(`/review/${id}/export-pdf`, {}, { responseType: 'blob' }).then(r => r.data),
}

export const dashboardApi = {
  get: () => api.get('/dashboard').then(r => r.data),
}

export const notificationApi = {
  list: (params?: object) => api.get('/notifications', { params }).then(r => r.data),
  markAllRead: () => api.patch('/notifications/read-all').then(r => r.data),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`).then(r => r.data),
}

export const adminApi = {
  getStats: () => api.get('/admin/stats').then(r => r.data),
  getUsers: (params?: object) => api.get('/admin/users', { params }).then(r => r.data),
  banUser: (id: string, reason: string) => api.patch(`/admin/user/${id}/ban`, { reason }).then(r => r.data),
  unbanUser: (id: string) => api.patch(`/admin/user/${id}/unban`).then(r => r.data),
  changeRole: (id: string, role: string) => api.patch(`/admin/user/${id}/role`, { role }).then(r => r.data),
  getAllReviews: (params?: object) => api.get('/admin/reviews', { params }).then(r => r.data),
  deleteReview: (id: string) => api.delete(`/admin/review/${id}`).then(r => r.data),
  getTemplates: () => api.get('/admin/templates').then(r => r.data),
  createTemplate: (data: object) => api.post('/admin/template', data).then(r => r.data),
  updateTemplate: (id: string, data: object) => api.patch(`/admin/template/${id}`, data).then(r => r.data),
}
