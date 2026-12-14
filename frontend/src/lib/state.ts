import { useEffect, useRef, useState } from 'react'

export function useLoad<T>(load: () => Promise<T>, version: number, identity: string | number = '') {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    load().then(
      (value) => { if (active) setData(value) },
      (reason: unknown) => { if (active) setError(String(reason instanceof Error ? reason.message : reason)) },
    ).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
    // The caller supplies the identity of the resource and its refresh version.
  }, [version, identity])

  return { data, error, loading }
}

export type Run = (action: () => Promise<void>) => Promise<void>

export function useActions() {
  const locked = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  const refresh = () => setVersion((value) => value + 1)
  const run: Run = async (action) => {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    setError('')
    try {
      await action()
      refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  return { busy, error, version, refresh, run }
}
