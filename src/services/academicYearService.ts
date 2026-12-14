import { API_ENDPOINTS } from '../config/api'
import { withSchoolMode } from './schoolMode'

export type AcademicYearStatus = 'Planned' | 'Active' | 'Completed'

export interface AcademicYearRecord {
  id: number
  school_id: number
  school_name: string
  academic_year: number
  year_label: string
  term: 1 | 2 | 3
  start_date: string
  end_date: string
  status: AcademicYearStatus
}

export type AcademicYearInput = Omit<AcademicYearRecord, 'id' | 'school_name'>

interface YearsResponse { academic_years?: AcademicYearRecord[]; academic_year?: AcademicYearRecord; message?: string }

async function request<T>(url: string, body?: object): Promise<T> {
  const response = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
    credentials: 'include',
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const result = await response.json().catch(() => null) as (T & { message?: string }) | null
  if (!response.ok) throw new Error(result?.message ?? 'Unable to save academic year settings.')
  return (result ?? {}) as T
}

export async function listAcademicYears(): Promise<AcademicYearRecord[]> {
  const result = await request<YearsResponse>(withSchoolMode(API_ENDPOINTS.academicYears))
  return Array.isArray(result.academic_years) ? result.academic_years : []
}

export async function createAcademicYear(input: AcademicYearInput): Promise<AcademicYearRecord> {
  const result = await request<YearsResponse>(withSchoolMode(API_ENDPOINTS.academicYearCreate), input)
  if (!result.academic_year) throw new Error('The server returned an invalid academic year response.')
  return result.academic_year
}

export async function updateAcademicYear(id: number, input: AcademicYearInput): Promise<AcademicYearRecord> {
  const result = await request<YearsResponse>(withSchoolMode(API_ENDPOINTS.academicYearUpdate), { id, ...input })
  if (!result.academic_year) throw new Error('The server returned an invalid academic year response.')
  return result.academic_year
}

export async function deleteAcademicYear(id: number): Promise<void> {
  await request<YearsResponse>(withSchoolMode(API_ENDPOINTS.academicYearDelete), { id })
}
