import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

// Legacy route: if someone navigates to /reset-password?token=... redirect them
// The new OTP-based flow lives entirely in /forgot-password
export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token')

  useEffect(() => {
    if (!token) {
      navigate('/forgot-password', { replace: true })
    }
  }, [token, navigate])

  return null
}
