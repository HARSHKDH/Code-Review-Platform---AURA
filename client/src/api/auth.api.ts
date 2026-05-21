import axios from 'axios'
import { api } from './axios'

export const authApi = {
  register: (data: { name: string; email: string; password: string }) =>
    api.post('/auth/register', data).then(r => r.data),

  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data).then(r => r.data),

  logout: () =>
    api.post('/auth/logout').then(r => r.data),

  refresh: () =>
    axios.post('/api/auth/refresh', {}, { withCredentials: true }).then(r => r.data),

  verifyOtp: (data: { email: string; otp: string }) =>
    api.post('/auth/verify-otp', data).then(r => r.data),

  resendOtp: (data: { email: string }) =>
    api.post('/auth/resend-otp', data).then(r => r.data),

  forgotPassword: (data: { email: string }) =>
    api.post('/auth/forgot-password', data).then(r => r.data),

  verifyPasswordOtp: (data: { email: string; otp: string }) =>
    api.post('/auth/verify-password-otp', data).then(r => r.data),

  resetPassword: (data: { token: string; newPassword: string }) =>
    api.post('/auth/reset-password', data).then(r => r.data),

  getMe: () =>
    api.get('/auth/me').then(r => r.data),
}
