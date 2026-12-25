import { API_ENDPOINTS } from '../config/api'
import { withSchoolMode } from './schoolMode'

export interface AssessmentRecord {
  id: number
  school_id: number
  school_name?: string
  name: string
  weight: number
  max_score: number
  status: 'Active' | 'Inactive'
}

export type AssessmentInput = Pick<AssessmentRecord, 'school_id' | 'name' | 'weight' | 'max_score'>

async function request<T>(url: string, body?: unknown): Promise<T> {
  const response = await fetch(withSchoolMode(url), {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? { Accept: 'application/json' } : { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const result = await response.json().catch(() => null) as (T & { message?: string }) | null
  if (!response.ok) throw new Error(result?.message ?? 'Unable to save assessment settings.')
  return (result ?? {}) as T
}

export async function listAssessments(schoolId?: number): Promise<AssessmentRecord[]> {
  const url = schoolId ? `${API_ENDPOINTS.assessments}&school_id=${encodeURIComponent(String(schoolId))}` : API_ENDPOINTS.assessments
  const result = await request<{ assessments?: AssessmentRecord[] }>(url)
  return Array.isArray(result.assessments) ? result.assessments : []
}

export async function createAssessment(input: AssessmentInput): Promise<AssessmentRecord> {
  const result = await request<{ assessment?: AssessmentRecord }>(API_ENDPOINTS.assessmentCreate, input)
  if (!result.assessment) throw new Error('The server returned an invalid assessment response.')
  return result.assessment
}

export async function updateAssessment(id: number, input: AssessmentInput): Promise<AssessmentRecord> {
  const result = await request<{ assessment?: AssessmentRecord }>(API_ENDPOINTS.assessmentUpdate, { id, ...input })
  if (!result.assessment) throw new Error('The server returned an invalid assessment response.')
  return result.assessment
}

export async function deleteAssessment(id: number): Promise<void> {
  await request<{ message?: string }>(API_ENDPOINTS.assessmentDelete, { id })
}
