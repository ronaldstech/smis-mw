import { API_ENDPOINTS } from '../config/api'
import { withSchoolMode } from './schoolMode'

export type SchoolType = 'Primary' | 'Secondary' | 'Combined'
export type SchoolStatus = 'Active' | 'Inactive'

export interface SchoolRecord {
  id: number
  code: string
  name: string
  type: SchoolType
  district: string
  address: string
  principal: string
  email: string
  phone: string
  status: SchoolStatus
  created_at?: string
  updated_at?: string
}

export type SchoolInput = Omit<SchoolRecord, 'id' | 'created_at' | 'updated_at'>

interface SchoolsListResponse {
  schools?: SchoolRecord[]
  message?: string
}

interface SchoolMutationResponse {
  school?: SchoolRecord
  message?: string
}

export async function listSchools(): Promise<SchoolRecord[]> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.schools), {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  })

  const result = await response.json().catch(() => null) as SchoolsListResponse | null
  if (!response.ok) {
    throw new Error(result?.message ?? 'Unable to load schools.')
  }
  return Array.isArray(result?.schools) ? result.schools : []
}

export async function createSchool(input: SchoolInput): Promise<SchoolRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.schoolCreate), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  })

  const result = await response.json().catch(() => null) as SchoolMutationResponse | null
  if (!response.ok) {
    throw new Error(result?.message ?? 'Unable to create the school.')
  }
  if (!result?.school) {
    throw new Error('The server returned an invalid school response.')
  }
  return result.school
}

export async function updateSchool(id: number, input: SchoolInput): Promise<SchoolRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.schoolUpdate), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ id, ...input }),
  })

  const result = await response.json().catch(() => null) as SchoolMutationResponse | null
  if (!response.ok) {
    throw new Error(result?.message ?? 'Unable to update the school.')
  }
  if (!result?.school) {
    throw new Error('The server returned an invalid school response.')
  }
  return result.school
}

export async function deleteSchool(id: number): Promise<void> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.schoolDelete), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ id }),
  })

  const result = await response.json().catch(() => null) as { message?: string } | null
  if (!response.ok) {
    throw new Error(result?.message ?? 'Unable to delete the school.')
  }
}
