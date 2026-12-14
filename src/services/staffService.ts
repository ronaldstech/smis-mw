import { API_ENDPOINTS } from '../config/api'
import { withSchoolMode } from './schoolMode'

export type StaffRole =
  | 'Teacher'
  | 'Head Teacher'
  | 'Deputy Head'
  | 'Administrator'
  | 'System Administrator'
  | 'School Administrator'
  | 'Support Staff'
export type StaffStatus = 'Active' | 'On Leave' | 'Inactive'

export interface StaffRecord {
  id: number
  staff_number: string
  full_name: string
  role: StaffRole
  department: string
  school_id: number | null
  school_name: string
  email: string
  phone: string
  status: StaffStatus
  created_at?: string
  updated_at?: string
}

export type StaffInput = Omit<StaffRecord, 'id' | 'school_name' | 'created_at' | 'updated_at'>

interface StaffListResponse {
  staff?: StaffRecord[]
  message?: string
}

interface StaffMutationResponse {
  staff?: StaffRecord
  message?: string
}

export async function listStaff(): Promise<StaffRecord[]> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.staff), {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  })

  const result = await response.json().catch(() => null) as StaffListResponse | null
  if (!response.ok) {
    throw new Error(result?.message ?? 'Unable to load staff.')
  }
  return Array.isArray(result?.staff) ? result.staff : []
}

export async function createStaff(input: StaffInput): Promise<StaffRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.staffCreate), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  })

  const result = await response.json().catch(() => null) as StaffMutationResponse | null
  if (!response.ok) {
    throw new Error(result?.message ?? 'Unable to create the staff record.')
  }
  if (!result?.staff) {
    throw new Error('The server returned an invalid staff response.')
  }
  return result.staff
}

export async function updateStaff(id: number, input: StaffInput): Promise<StaffRecord> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.staffUpdate), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ id, ...input }),
  })

  const result = await response.json().catch(() => null) as StaffMutationResponse | null
  if (!response.ok) {
    throw new Error(result?.message ?? 'Unable to update the staff record.')
  }
  if (!result?.staff) {
    throw new Error('The server returned an invalid staff response.')
  }
  return result.staff
}

export async function deleteStaff(id: number): Promise<void> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.staffDelete), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ id }),
  })

  const result = await response.json().catch(() => null) as { message?: string } | null
  if (!response.ok) {
    throw new Error(result?.message ?? 'Unable to delete the staff record.')
  }
}
