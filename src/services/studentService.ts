import { API_ENDPOINTS } from '../config/api'
import { getSchoolMode, withSchoolMode, type SchoolMode } from './schoolMode'

export type StudentGender = 'Female' | 'Male' | 'Other'
export type StudentStatus = 'Active' | 'Inactive' | 'Graduated' | 'Transferred'

export interface StudentRecord {
  id: number
  student_number: string
  full_name: string
  first_name: string
  last_name: string
  middle_name: string
  gender: StudentGender
  date_of_birth: string
  grade: string
  school_id: number
  school_name: string
  guardian_name: string
  guardian_phone: string
  email: string
  status: StudentStatus
  created_at?: string
  updated_at?: string
}

export type StudentInput = Omit<StudentRecord, 'id' | 'student_number' | 'full_name' | 'school_name' | 'created_at' | 'updated_at'>

interface StudentListResponse {
  students?: StudentRecord[]
  message?: string
}

interface StudentMutationResponse {
  student?: StudentRecord
  message?: string
}

async function parseResponse<T>(response: Response, fallbackMessage: string): Promise<T> {
  const result = await response.json().catch(() => null) as (T & { message?: string }) | null
  if (!response.ok) throw new Error(result?.message ?? fallbackMessage)
  return result as T
}

export async function listStudents(mode: SchoolMode = getSchoolMode()): Promise<StudentRecord[]> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.students, mode), {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  })
  const result = await parseResponse<StudentListResponse>(response, 'Unable to load students.')
  return Array.isArray(result?.students) ? result.students : []
}

export async function createStudent(input: StudentInput, mode: SchoolMode = getSchoolMode()): Promise<StudentRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.studentCreate, mode), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  })
  const result = await parseResponse<StudentMutationResponse>(response, 'Unable to create the student record.')
  if (!result.student) throw new Error('The server returned an invalid student response.')
  return result.student
}

export async function updateStudent(id: number, input: StudentInput): Promise<StudentRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.studentUpdate), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ id, ...input }),
  })
  const result = await parseResponse<StudentMutationResponse>(response, 'Unable to update the student record.')
  if (!result.student) throw new Error('The server returned an invalid student response.')
  return result.student
}

export async function deleteStudent(id: number): Promise<void> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.studentDelete), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ id }),
  })
  await parseResponse<{ message?: string }>(response, 'Unable to delete the student record.')
}
