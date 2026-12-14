export type SchoolMode = 'day' | 'open'

const STORAGE_KEY = 'smis.schoolMode'
export const SCHOOL_MODE_EVENT = 'smis:school-mode-change'

export function getSchoolMode(): SchoolMode {
  const value = localStorage.getItem(STORAGE_KEY)
  return value === 'open' ? 'open' : 'day'
}

export function setSchoolMode(mode: SchoolMode) {
  localStorage.setItem(STORAGE_KEY, mode)
  window.dispatchEvent(new CustomEvent<SchoolMode>(SCHOOL_MODE_EVENT, { detail: mode }))
}

export function withSchoolMode(url: string, mode: SchoolMode = getSchoolMode()): string {
  const separator = url.includes('?') ? '&' : '?'
  return `${url}${separator}school_mode=${encodeURIComponent(mode)}`
}

export function schoolModeLabel(mode: SchoolMode): string {
  return mode === 'open' ? 'Open School' : 'Day School'
}
