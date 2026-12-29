import { useState } from 'react'

/** A choice kept in this browser. */
export function useKept(key: string, first: boolean) {
  const [on, set] = useState(() => (localStorage.getItem(`baobao-${key}`) ?? String(first)) === 'true')
  return [on, (next: boolean) => { localStorage.setItem(`baobao-${key}`, String(next)); set(next) }] as const
}
