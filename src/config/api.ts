const API_BASE_URL = import.meta.env.DEV
  ? '/smis-backend/index.php'
  : (import.meta.env.VITE_API_URL ?? 'http://192.168.1.168/smis-backend/index.php')

export const API_ENDPOINTS = {
  auth: API_BASE_URL,
  currentUser: `${API_BASE_URL}?action=me`,
  logout: `${API_BASE_URL}?action=logout`,
} as const
