import { API_ENDPOINTS } from '../config/api'
import { withSchoolMode, type SchoolMode } from './schoolMode'

export type SubjectStatus = 'Active' | 'Inactive'
export type SubjectDepartment = 'Sciences' | 'Humanities' | 'Languages'

export interface SubjectRecord {
  id: number
  school_mode: SchoolMode
  subject_code: string
  subject_name: string
  department: SubjectDepartment
  status: SubjectStatus
  created_at?: string
  updated_at?: string
}

export type SubjectInput = Omit<SubjectRecord, 'id' | 'school_mode' | 'created_at' | 'updated_at'>

interface SubjectListResponse { subjects?: SubjectRecord[]; message?: string }
interface SubjectMutationResponse { subject?: SubjectRecord; message?: string }

async function readResponse<T>(response: Response, fallback: string): Promise<T> {
  const result = await response.json().catch(() => null) as (T & { message?: string }) | null
  if (!response.ok) throw new Error(result?.message ?? fallback)
  return result as T
}

export async function listSubjects(mode?: SchoolMode): Promise<SubjectRecord[]> {
  const modes = mode ? [mode] : (['day', 'open'] as SchoolMode[])
  const responses = await Promise.all(modes.map(async (mode) => {
    const response = await fetch(withSchoolMode(API_ENDPOINTS.subjects, mode), { headers: { Accept: 'application/json' }, credentials: 'include' })
    const result = await readResponse<SubjectListResponse>(response, 'Unable to load subjects.')
    return Array.isArray(result?.subjects) ? result.subjects : []
  }))
  const subjectsById = new Map<number, SubjectRecord>()
  responses.flat().forEach((subject) => subjectsById.set(subject.id, subject))
  return [...subjectsById.values()]
}

export async function createSubject(input: SubjectInput): Promise<SubjectRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.subjectCreate), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include',
    body: JSON.stringify(input),
  })
  const result = await readResponse<SubjectMutationResponse>(response, 'Unable to create the subject.')
  if (!result.subject) throw new Error('The server returned an invalid subject response.')
  return result.subject
}

export async function updateSubject(id: number, input: SubjectInput): Promise<SubjectRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.subjectUpdate), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include',
    body: JSON.stringify({ id, ...input }),
  })
  const result = await readResponse<SubjectMutationResponse>(response, 'Unable to update the subject.')
  if (!result.subject) throw new Error('The server returned an invalid subject response.')
  return result.subject
}

export async function deleteSubject(id: number): Promise<void> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.subjectDelete), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include',
    body: JSON.stringify({ id }),
  })
  await readResponse<{ message?: string }>(response, 'Unable to delete the subject.')
}

