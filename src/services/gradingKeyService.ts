import { API_ENDPOINTS } from '../config/api'
import { withSchoolMode } from './schoolMode'

export type GradingLevel = 'senior' | 'junior'

export interface GradingKeyRecord {
  id: number
  school_id: number
  school_name: string
  level: GradingLevel
  grade: string
  min_score: number
  max_score: number
  remark: string
  created_at?: string
  updated_at?: string
}

export type GradingKeyInput = Omit<GradingKeyRecord, 'id' | 'school_name' | 'created_at' | 'updated_at'>

interface GradingKeyListResponse { grading_keys?: GradingKeyRecord[]; message?: string }
interface GradingKeyMutationResponse { grading_key?: GradingKeyRecord; message?: string }

async function readResponse<T>(response: Response, fallback: string): Promise<T> {
  const result = await response.json().catch(() => null) as (T & { message?: string }) | null
  if (!response.ok) throw new Error(result?.message ?? fallback)
  return result as T
}

export async function listGradingKeys(): Promise<GradingKeyRecord[]> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.gradingKeys), { headers: { Accept: 'application/json' }, credentials: 'include' })
  const result = await readResponse<GradingKeyListResponse>(response, 'Unable to load grading keys.')
  return Array.isArray(result?.grading_keys) ? result.grading_keys : []
}

export async function createGradingKey(input: GradingKeyInput): Promise<GradingKeyRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.gradingKeyCreate), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include',
    body: JSON.stringify(input),
  })
  const result = await readResponse<GradingKeyMutationResponse>(response, 'Unable to create the grading key.')
  if (!result.grading_key) throw new Error('The server returned an invalid grading key response.')
  return result.grading_key
}

export async function updateGradingKey(id: number, input: GradingKeyInput): Promise<GradingKeyRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.gradingKeyUpdate), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include',
    body: JSON.stringify({ id, ...input }),
  })
  const result = await readResponse<GradingKeyMutationResponse>(response, 'Unable to update the grading key.')
  if (!result.grading_key) throw new Error('The server returned an invalid grading key response.')
  return result.grading_key
}

export async function deleteGradingKey(id: number): Promise<void> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.gradingKeyDelete), {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include',
    body: JSON.stringify({ id }),
  })
  await readResponse<{ message?: string }>(response, 'Unable to delete the grading key.')
}
