import { API_ENDPOINTS } from '../config/api'
import { withSchoolMode, type SchoolMode } from './schoolMode'
import type { GradingLevel } from './gradingKeyService'
import type { SubjectTeacherRecord } from './subjectTeacherService'
import type { AssessmentRecord } from './assessmentService'

export interface StudentMarkRow {
  student_id: number
  student_number: string
  full_name: string
  gender: string
  class_level: string
  mark_id: number | null
  score: number | null
  grade: string
  remark: string
  updated_at?: string | null
  assessment_scores?: { assessment_id: number; score: number | null }[]
}

export interface GradingRule {
  id: number
  level: GradingLevel
  grade: string
  min_score: number
  max_score: number
  remark: string
}

export interface MarksRosterResponse {
  assignment: SubjectTeacherRecord
  students: StudentMarkRow[]
  grading_rules: GradingRule[]
  assessments?: AssessmentRecord[]
}

export interface MarkEntryInput {
  student_id: number
  score: number | null
  assessment_scores?: { assessment_id: number; score: number | null }[]
}

interface SaveMarksResponse {
  message?: string
  saved_count?: number
  students?: StudentMarkRow[]
}

async function readResponse<T>(response: Response, fallback: string): Promise<T> {
  const result = (await response.json().catch(() => null)) as (T & { message?: string }) | null
  if (!response.ok) throw new Error(result?.message ?? fallback)
  return (result ?? {}) as T
}

export async function loadMarksForAssignment(subjectTeacherId: number, mode?: SchoolMode): Promise<MarksRosterResponse> {
  const url = `${withSchoolMode(API_ENDPOINTS.marks, mode)}&subject_teacher_id=${encodeURIComponent(String(subjectTeacherId))}`
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
  })
  const result = await readResponse<MarksRosterResponse>(response, 'Unable to load marks for this assignment.')
  if (!Array.isArray(result.students)) throw new Error('The marks response did not include a student roster.')
  return result
}

export async function saveMarksBatch(
  subjectTeacherId: number,
  entries: MarkEntryInput[],
): Promise<SaveMarksResponse> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.marksSave), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      subject_teacher_id: subjectTeacherId,
      entries,
    }),
  })
  return readResponse<SaveMarksResponse>(response, 'Unable to save marks.')
}

export async function deleteMark(markId: number): Promise<void> {
  const response = await fetch(withSchoolMode(API_ENDPOINTS.markDelete), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ id: markId }),
  })
  await readResponse<{ message?: string }>(response, 'Unable to clear mark.')
}
