import { useEffect, useState } from 'react'
import { onSnapshot, type DocumentReference, type Query } from 'firebase/firestore'
import { errMessage } from './format'

interface Live<T> {
  data: T
  loading: boolean
  error: string | null
}

/**
 * Real-time Firestore query. Pass a stable `key` that changes whenever the query
 * changes (queries are objects, so they cannot be compared directly).
 */
export function useLiveQuery<T>(q: Query | null, key: string): Live<T[]> {
  const [state, setState] = useState<Live<T[]>>({ data: [], loading: Boolean(q), error: null })
  useEffect(() => {
    if (!q) {
      setState({ data: [], loading: false, error: null })
      return
    }
    setState((s) => ({ ...s, loading: true, error: null }))
    return onSnapshot(
      q,
      (snap) => setState({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T), loading: false, error: null }),
      (err) => {
        console.error(`[firestore] ${key}`, err)
        setState({ data: [], loading: false, error: errMessage(err) })
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}

export function useLiveDoc<T>(ref: DocumentReference | null, key: string): Live<T | null> {
  const [state, setState] = useState<Live<T | null>>({ data: null, loading: Boolean(ref), error: null })
  useEffect(() => {
    if (!ref) {
      setState({ data: null, loading: false, error: null })
      return
    }
    return onSnapshot(
      ref,
      (d) => setState({ data: d.exists() ? ({ id: d.id, ...d.data() } as T) : null, loading: false, error: null }),
      (err) => setState({ data: null, loading: false, error: errMessage(err) }),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}

export function useDebounced<T>(value: T, ms = 200) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}
