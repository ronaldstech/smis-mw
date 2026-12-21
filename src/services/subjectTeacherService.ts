import { API_ENDPOINTS } from '../config/api'
import { withSchoolMode, type SchoolMode } from './schoolMode'

export type SubjectTeacherStatus = 'Active' | 'Inactive'
export type ClassLevel = 'Form 1' | 'Form 2' | 'Form 3' | 'Form 4'

export interface SubjectTeacherRecord {
  id: number
  school_id: number
  school_name: string
  school_mode: SchoolMode
  academic_year_id: number
  year_label: string
  term: number
  subject_id: number
  subject_code: string
  subject_name: string
  staff_id: number
  staff_number: string
  staff_name: string
  staff_role: string
  class_level: ClassLevel
  status: SubjectTeacherStatus
  created_at?: string
  updated_at?: string
}

export interface SubjectTeacherInput {
  school_id: number
  academic_year_id: number
  subject_id: number
  staff_id: number
  class_level: ClassLevel
  status: SubjectTeacherStatus
}

interface SubjectTeacherListResponse {
  subject_teachers?: SubjectTeacherRecord[]
  message?: string
}

interface SubjectTeacherMutationResponse {
  subject_teacher?: SubjectTeacherRecord
  message?: string
}

async function readResponse<T>(response: Response, fallback: string): Promise<T> {
  const result = (await response.json().catch(() => null)) as (T & { message?: string }) | null
  if (!response.ok) throw new Error(result?.message ?? fallback)
  return (result ?? {}) as T
}

export async function listSubjectTeachers(): Promise<SubjectTeacherRecord[]> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.subjectTeachers), {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  })
  const result = await readResponse<SubjectTeacherListResponse>(response, 'Unable to load subject teachers.')
  return Array.isArray(result.subject_teachers) ? result.subject_teachers : []
}

export async function createSubjectTeacher(input: SubjectTeacherInput): Promise<SubjectTeacherRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.subjectTeacherCreate), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  })
  const result = await readResponse<SubjectTeacherMutationResponse>(response, 'Unable to assign subject teacher.')
  if (!result.subject_teacher) throw new Error('The server returned an invalid assignment response.')
  return result.subject_teacher
}

export async function updateSubjectTeacher(id: number, input: SubjectTeacherInput): Promise<SubjectTeacherRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.subjectTeacherUpdate), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ id, ...input }),
  })
  const result = await readResponse<SubjectTeacherMutationResponse>(response, 'Unable to update subject teacher.')
  if (!result.subject_teacher) throw new Error('The server returned an invalid assignment response.')
  return result.subject_teacher
}

export async function deleteSubjectTeacher(id: number): Promise<void> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.subjectTeacherDelete), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ id }),
  })
  await readResponse<{ message?: string }>(response, 'Unable to remove subject teacher.')
}
