import { API_ENDPOINTS } from '../config/api'

export interface AuthenticatedUser {
  id: number
  name: string
  email: string
  role: string
  school_id?: number | null
  staff_number?: string | null
  phone?: string | null
}

export async function updateMyProfile(input: { name: string; email: string; phone: string }): Promise<AuthenticatedUser> {
  const response = await fetch(API_ENDPOINTS.updateProfile, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include',
    body: JSON.stringify(input),
  })
  const result = await response.json().catch(() => null) as { user?: AuthenticatedUser; message?: string } | null
  if (!response.ok) throw new Error(result?.message ?? 'Unable to update your profile.')
  if (!result?.user) throw new Error('The server returned an invalid profile response.')
  return result.user
}

export async function changeMyPassword(input: { current_password: string; new_password: string }): Promise<void> {
  const response = await fetch(API_ENDPOINTS.changePassword, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, credentials: 'include',
    body: JSON.stringify(input),
  })
  const result = await response.json().catch(() => null) as { message?: string } | null
  if (!response.ok) throw new Error(result?.message ?? 'Unable to change your password.')
}

interface LoginResponse {
  message: string
  user: AuthenticatedUser
}

export async function signIn(identifier: string, password: string): Promise<AuthenticatedUser> {
  const response = await fetch(API_ENDPOINTS.auth, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ identifier, password }),
  })

  const result = await response.json().catch(() => null) as LoginResponse | null
  if (!response.ok) {
    throw new Error(result?.message ?? 'Unable to sign in. Please try again.')
  }
  if (!result?.user) {
    throw new Error('The server returned an invalid sign-in response.')
  }
  return result.user
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const response = await fetch(API_ENDPOINTS.currentUser, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  })

  const result = await response.json().catch(() => null) as LoginResponse | null
  if (response.status === 401) return null
  if (!response.ok) throw new Error(result?.message ?? 'Unable to restore the session.')
  return result?.user ?? null
}

export async function signOut(): Promise<void> {
  const response = await fetch(API_ENDPOINTS.logout, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    credentials: 'include',
  })
  if (!response.ok) throw new Error('Unable to sign out from the server.')
}

export function hasWorkspaceAccess(user: AuthenticatedUser): boolean {
  return ['admin', 'system_admin', 'school_admin', 'teacher'].includes(user.role.trim().toLowerCase())
}

export function isWorkspaceAdmin(user: AuthenticatedUser): boolean {
  return ['admin', 'system_admin', 'school_admin'].includes(user.role.trim().toLowerCase())
}

export function isSystemAdministrator(user: AuthenticatedUser): boolean {
  return ['admin', 'system_admin'].includes(user.role.trim().toLowerCase())
}

