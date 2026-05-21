import { ReactNode } from 'react'
import Sidebar from './Sidebar'

interface Props {
  children: ReactNode
  className?: string
}

export default function AppLayout({ children, className }: Props) {
  return (
    <div className="flex min-h-screen bg-zinc-950">
      <Sidebar />
      <main className={`flex-1 min-w-0 overflow-auto ${className || ''}`}>
        {children}
      </main>
    </div>
  )
}
