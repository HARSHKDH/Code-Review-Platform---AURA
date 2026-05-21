import { useEffect, useRef } from 'react'

export function usePolling(
  fn: () => Promise<void>,
  interval: number,
  active: boolean
) {
  const savedFn = useRef(fn)
  useEffect(() => { savedFn.current = fn }, [fn])

  useEffect(() => {
    if (!active) return
    const tick = () => savedFn.current()
    tick()
    const id = setInterval(tick, interval)
    return () => clearInterval(id)
  }, [active, interval])
}
