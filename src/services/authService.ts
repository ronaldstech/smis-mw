import { API_ENDPOINTS } from '../config/api'

export interface AuthenticatedUser {
  id: number
  name: string
  email: string
  role: string
}

interface LoginResponse {
  message: string
  user: AuthenticatedUser
}

export async function signIn(email: string, password: string): Promise<AuthenticatedUser> {
  const response = await fetch(API_ENDPOINTS.auth, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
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

