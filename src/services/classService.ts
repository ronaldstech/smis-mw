import { API_ENDPOINTS } from '../config/api'
import { withSchoolMode } from './schoolMode'

export type ClassStatus = 'Active' | 'Inactive'

export interface ClassRecord {
  id: number
  class_name: string
  section: string
  academic_year: number
  school_id: number
  school_name: string
  teacher_id: number | null
  teacher_name: string
  capacity: number
  status: ClassStatus
  created_at?: string
  updated_at?: string
}

export type ClassInput = Omit<ClassRecord, 'id' | 'school_name' | 'teacher_name' | 'created_at' | 'updated_at'>

interface ClassListResponse { classes?: ClassRecord[]; message?: string }
interface ClassMutationResponse { class?: ClassRecord; message?: string }

async function readResponse<T>(response: Response, fallback: string): Promise<T> {
  const result = await response.json().catch(() => null) as (T & { message?: string }) | null
  if (!response.ok) throw new Error(result?.message ?? fallback)
  return result as T
}

export async function listClasses(): Promise<ClassRecord[]> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.classes), { headers: { Accept: 'application/json' }, credentials: 'include' })
  const result = await readResponse<ClassListResponse>(response, 'Unable to load classes.')
  return Array.isArray(result?.classes) ? result.classes : []
}

export async function createClass(input: ClassInput): Promise<ClassRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.classCreate), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include',
    body: JSON.stringify(input),
  })
  const result = await readResponse<ClassMutationResponse>(response, 'Unable to create the class.')
  if (!result.class) throw new Error('The server returned an invalid class response.')
  return result.class
}

export async function updateClass(id: number, input: ClassInput): Promise<ClassRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.classUpdate), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include',
    body: JSON.stringify({ id, ...input }),
  })
  const result = await readResponse<ClassMutationResponse>(response, 'Unable to update the class.')
  if (!result.class) throw new Error('The server returned an invalid class response.')
  return result.class
}

export async function deleteClass(id: number): Promise<void> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.classDelete), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include',
    body: JSON.stringify({ id }),
  })
  await readResponse<{ message?: string }>(response, 'Unable to delete the class.')
}
