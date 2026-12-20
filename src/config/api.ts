const DEFAULT_API_URL = 'https://last-minute-mw.online/smis-mw-api/index.php'
const configuredApiUrl = import.meta.env.VITE_API_URL ?? DEFAULT_API_URL

const API_BASE_URL = import.meta.env.DEV
  ? new URL(configuredApiUrl).pathname
  : configuredApiUrl

export const API_ENDPOINTS = {
  auth: API_BASE_URL,
  currentUser: `${API_BASE_URL}?action=me`,
  logout: `${API_BASE_URL}?action=logout`,
  schools: `${API_BASE_URL}?action=schools`,
  schoolCreate: `${API_BASE_URL}?action=schools/create`,
  schoolUpdate: `${API_BASE_URL}?action=schools/update`,
  schoolDelete: `${API_BASE_URL}?action=schools/delete`,
  staff: `${API_BASE_URL}?action=staff`,
  staffCreate: `${API_BASE_URL}?action=staff/create`,
  staffUpdate: `${API_BASE_URL}?action=staff/update`,
  staffDelete: `${API_BASE_URL}?action=staff/delete`,
  students: `${API_BASE_URL}?action=students`,
  studentCreate: `${API_BASE_URL}?action=students/create`,
  studentUpdate: `${API_BASE_URL}?action=students/update`,
  studentDelete: `${API_BASE_URL}?action=students/delete`,
  academicYears: `${API_BASE_URL}?action=academic-years`,
  academicYearCreate: `${API_BASE_URL}?action=academic-years/create`,
  academicYearUpdate: `${API_BASE_URL}?action=academic-years/update`,
  academicYearDelete: `${API_BASE_URL}?action=academic-years/delete`,
  subjects: `${API_BASE_URL}?action=subjects`,
  subjectCreate: `${API_BASE_URL}?action=subjects/create`,
  subjectUpdate: `${API_BASE_URL}?action=subjects/update`,
  subjectDelete: `${API_BASE_URL}?action=subjects/delete`,
  gradingKeys: `${API_BASE_URL}?action=grading-keys`,
  gradingKeyCreate: `${API_BASE_URL}?action=grading-keys/create`,
  gradingKeyUpdate: `${API_BASE_URL}?action=grading-keys/update`,
  gradingKeyDelete: `${API_BASE_URL}?action=grading-keys/delete`,
} as const
