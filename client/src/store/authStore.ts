import { create } from 'zustand'

interface User {
  id: string
  name: string
  email: string
  role: 'USER' | 'ADMIN'
  avatarUrl?: string | null
}

interface AuthStore {
  user: User | null
  accessToken: string | null
  isAuthenticated: boolean
  setUser: (user: User) => void
  setAccessToken: (token: string) => void
  logout: () => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,

  setUser: (user) => set({ user, isAuthenticated: true }),
  
  setAccessToken: (accessToken) => set({ accessToken }),

  logout: () => set({ user: null, accessToken: null, isAuthenticated: false }),
}))
