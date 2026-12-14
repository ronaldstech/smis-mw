import { useEffect, useState } from 'react'
import { getSchoolMode, SCHOOL_MODE_EVENT, type SchoolMode } from '../services/schoolMode'

export function useSchoolMode() {
  const [mode, setMode] = useState<SchoolMode>(getSchoolMode)

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<SchoolMode>).detail
      setMode(detail === 'open' ? 'open' : getSchoolMode())
    }
    window.addEventListener(SCHOOL_MODE_EVENT, handler)
    return () => window.removeEventListener(SCHOOL_MODE_EVENT, handler)
  }, [])

  return mode
}
