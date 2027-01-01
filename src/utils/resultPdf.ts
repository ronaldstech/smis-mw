import type { AssessmentRecord } from '../services/assessmentService'
import type { GradingRule, StudentMarkRow } from '../services/markService'
import { schoolModeLabel } from '../services/schoolMode'
import type { SubjectTeacherRecord } from '../services/subjectTeacherService'

export interface ResultPdfPayload {
  assignment: SubjectTeacherRecord
  students: StudentMarkRow[]
  assessments: AssessmentRecord[]
  gradingRules: GradingRule[]
  enteredCount: number
  averageScore: string
  weightedScoreForStudent: (student: StudentMarkRow, assessments: AssessmentRecord[]) => number | null
}

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN_X = 36
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2

function pdfText(value: string): string {
  const normalized = value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
  return normalized
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function truncate(value: string, maxChars: number): string {
  const trimmed = value.trim()
  if (trimmed.length <= maxChars) return trimmed
  return `${trimmed.slice(0, Math.max(0, maxChars - 3)).trimEnd()}...`
}

function buildPdfBlob(pageStreams: string[]): Blob {
  const encoder = new TextEncoder()
  const objects: string[] = []

  // 1: Catalog, 2: Pages
  const pageCount = pageStreams.length
  const pageIds = pageStreams.map((_, index) => 5 + index * 2)
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`)
  // 3: Helvetica, 4: Helvetica-Bold
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n')
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n')

  for (let index = 0; index < pageStreams.length; index += 1) {
    const stream = pageStreams[index]
    const streamLength = encoder.encode(stream).length
    const pageObjId = 5 + index * 2
    const contentObjId = pageObjId + 1
    objects.push(
      `${pageObjId} 0 obj\n` +
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`,
    )
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${streamLength} >>\nstream\n${stream}\nendstream\nendobj\n`,
    )
  }

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = [0]
  for (const obj of objects) {
    offsets.push(encoder.encode(pdf).length)
    pdf += obj
  }

  const xrefOffset = encoder.encode(pdf).length
  pdf += `xref\n0 ${objects.length + 1}\n`
  pdf += '0000000000 65535 f \n'
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`

  return new Blob([encoder.encode(pdf)], { type: 'application/pdf' })
}

function sanitizeFilename(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'results'
}

export function downloadAssignmentResultPdf(payload: ResultPdfPayload): string {
  const { assignment, students, assessments, gradingRules, enteredCount, averageScore, weightedScoreForStudent } = payload
  const assessmentWeight = assessments.reduce((total, assessment) => total + assessment.weight, 0)
  const endTermWeight = Math.max(0, 100 - assessmentWeight)
  const hasAssessments = assessments.length > 0 && assessmentWeight > 0

  const columns = hasAssessments
    ? [
        { label: '#', x: MARGIN_X + 8 },
        { label: 'Student Name', x: MARGIN_X + 34 },
        { label: `Assess (${assessmentWeight}%)`, x: MARGIN_X + 188 },
        { label: `End Term (${endTermWeight}%)`, x: MARGIN_X + 264 },
        { label: 'Total', x: MARGIN_X + 342 },
        { label: 'Grade', x: MARGIN_X + 398 },
        { label: 'Remark', x: MARGIN_X + 444 },
      ]
    : [
        { label: '#', x: MARGIN_X + 8 },
        { label: 'Student Name', x: MARGIN_X + 38 },
        { label: 'Score', x: MARGIN_X + 286 },
        { label: 'Grade', x: MARGIN_X + 362 },
        { label: 'Remark', x: MARGIN_X + 422 },
      ]

  const rowsPerFirstPage = 23
  const rowsPerNextPage = 30
  const chunks: StudentMarkRow[][] = []
  if (students.length === 0) {
    chunks.push([])
  } else {
    chunks.push(students.slice(0, rowsPerFirstPage))
    for (let offset = rowsPerFirstPage; offset < students.length; offset += rowsPerNextPage) {
      chunks.push(students.slice(offset, offset + rowsPerNextPage))
    }
  }

  const generatedAt = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  const totalPages = chunks.length
  const pageStreams = chunks.map((chunk, pageIndex) => {
    const ops: string[] = []
    const isFirstPage = pageIndex === 0
    let y = PAGE_HEIGHT - 36

    const drawText = (text: string, x: number, yPos: number, font: 'F1' | 'F2', size: number, rgb = '0.125 0.192 0.161') => {
      ops.push(`BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x.toFixed(2)} ${yPos.toFixed(2)} Tm (${pdfText(text)}) Tj ET`)
    }

    const drawCenteredText = (text: string, yPos: number, font: 'F1' | 'F2', size: number, rgb = '1 1 1') => {
      const approxWidth = text.length * size * (font === 'F2' ? 0.54 : 0.49)
      const x = Math.max(MARGIN_X + 12, (PAGE_WIDTH - approxWidth) / 2)
      drawText(text, x, yPos, font, size, rgb)
    }

    if (isFirstPage) {
      // Top dark green banner with centered school name
      ops.push(`0.157 0.322 0.247 rg ${MARGIN_X} ${(y - 54).toFixed(2)} ${CONTENT_WIDTH} 54 re f`)
      drawCenteredText(
        truncate((assignment.school_name || 'School').toUpperCase(), 48),
        y - 24,
        'F2',
        14,
        '1 1 1',
      )
      drawCenteredText(
        `SUBJECT RESULTS REPORT  •  ${assignment.year_label}  •  ${schoolModeLabel(assignment.school_mode)}`,
        y - 41,
        'F1',
        9.5,
        '0.84 0.91 0.86',
      )
      y -= 68

      // Metadata summary box
      ops.push(`0.969 0.976 0.965 rg ${MARGIN_X} ${(y - 68).toFixed(2)} ${CONTENT_WIDTH} 68 re f`)
      ops.push(`0.863 0.894 0.859 RG 0.8 w ${MARGIN_X} ${(y - 68).toFixed(2)} ${CONTENT_WIDTH} 68 re S`)

      drawText('SUBJECT', MARGIN_X + 14, y - 18, 'F2', 8, '0.45 0.51 0.47')
      drawText(truncate(`${assignment.subject_name} (${assignment.subject_code})`, 34), MARGIN_X + 14, y - 31, 'F2', 10.5)
      drawText('TEACHER', MARGIN_X + 14, y - 48, 'F2', 8, '0.45 0.51 0.47')
      drawText(truncate(`${assignment.staff_name} (${assignment.staff_number})`, 34), MARGIN_X + 14, y - 60, 'F1', 10)

      drawText('CLASS LEVEL', MARGIN_X + 240, y - 18, 'F2', 8, '0.45 0.51 0.47')
      drawText(assignment.class_level, MARGIN_X + 240, y - 31, 'F2', 10.5)
      drawText('MARKS ENTERED', MARGIN_X + 240, y - 48, 'F2', 8, '0.45 0.51 0.47')
      drawText(`${enteredCount} / ${students.length}`, MARGIN_X + 240, y - 60, 'F1', 10)

      drawText('CLASS AVERAGE', MARGIN_X + 390, y - 18, 'F2', 8, '0.45 0.51 0.47')
      const avgNumber = Number(averageScore)
      drawText(averageScore === '—' || Number.isNaN(avgNumber) ? '-' : `${Math.round(avgNumber)}%`, MARGIN_X + 390, y - 31, 'F2', 10.5)
      drawText('GENERATED', MARGIN_X + 390, y - 48, 'F2', 8, '0.45 0.51 0.47')
      drawText(generatedAt, MARGIN_X + 390, y - 60, 'F1', 10)

      y -= 84
    } else {
      drawText(
        `${assignment.subject_name} (${assignment.subject_code}) — ${assignment.class_level} — ${assignment.staff_name}`,
        MARGIN_X,
        y - 12,
        'F2',
        10,
        '0.35 0.42 0.37',
      )
      y -= 26
    }

    // Table header
    const headerHeight = 24
    ops.push(`0.929 0.957 0.922 rg ${MARGIN_X} ${(y - headerHeight).toFixed(2)} ${CONTENT_WIDTH} ${headerHeight} re f`)
    ops.push(`0.82 0.87 0.81 RG 0.8 w ${MARGIN_X} ${(y - headerHeight).toFixed(2)} ${CONTENT_WIDTH} ${headerHeight} re S`)
    for (const col of columns) {
      drawText(col.label, col.x, y - 16, 'F2', 9, '0.157 0.322 0.247')
    }
    y -= headerHeight

    // Table rows
    const rowHeight = 22
    const startIndex = pageIndex === 0 ? 0 : rowsPerFirstPage + (pageIndex - 1) * rowsPerNextPage
    chunk.forEach((student, rowIdx) => {
      if (rowIdx % 2 === 1) {
        ops.push(`0.976 0.984 0.976 rg ${MARGIN_X} ${(y - rowHeight).toFixed(2)} ${CONTENT_WIDTH} ${rowHeight} re f`)
      }
      ops.push(`0.89 0.92 0.88 RG 0.5 w ${MARGIN_X} ${(y - rowHeight).toFixed(2)} ${CONTENT_WIDTH} ${rowHeight} re S`)

      const hasAssessmentScore = assessments.some((assessment) =>
        student.assessment_scores?.some((entry) => entry.assessment_id === assessment.id && entry.score !== null),
      )
      const assessmentTotal = hasAssessmentScore
        ? assessments.reduce((total, assessment) => {
            const entryScore = student.assessment_scores?.find((entry) => entry.assessment_id === assessment.id)?.score
            return total + (entryScore === undefined || entryScore === null || assessment.max_score <= 0
              ? 0
              : (entryScore / assessment.max_score) * assessment.weight)
          }, 0)
        : null
      const endTermWeighted = student.score === null ? null : (student.score / 100) * endTermWeight
      const computedScore = weightedScoreForStudent(student, assessments)

      const assessmentLabel = assessmentTotal === null ? '-' : String(Math.round(assessmentTotal))
      const endTermLabel = endTermWeighted === null ? '-' : String(Math.round(endTermWeighted))
      const totalLabel = computedScore === null ? '-' : String(Math.round(computedScore))
      const matchedRule = computedScore !== null && gradingRules.length > 0
        ? gradingRules.find((rule) => {
            const rounded = Math.round(computedScore)
            return rounded >= rule.min_score && rounded <= rule.max_score
          })
        : undefined
      const gradeLabel = matchedRule?.grade || student.grade || '-'
      const remarkLabel = matchedRule?.remark || student.remark || '-'

      drawText(String(startIndex + rowIdx + 1), columns[0].x, y - 15, 'F1', 9, '0.45 0.51 0.47')
      if (hasAssessments) {
        drawText(truncate(student.full_name, 26), columns[1].x, y - 15, 'F2', 9)
        drawText(assessmentLabel, columns[2].x, y - 15, 'F1', 9)
        drawText(endTermLabel, columns[3].x, y - 15, 'F1', 9)
        drawText(totalLabel, columns[4].x, y - 15, 'F2', 9)
        drawText(truncate(gradeLabel, 7), columns[5].x, y - 15, 'F2', 9)
        drawText(truncate(remarkLabel, 14), columns[6].x, y - 15, 'F1', 9, '0.35 0.42 0.37')
      } else {
        drawText(truncate(student.full_name, 38), columns[1].x, y - 15, 'F2', 9)
        drawText(totalLabel, columns[2].x, y - 15, 'F2', 9)
        drawText(truncate(gradeLabel, 8), columns[3].x, y - 15, 'F2', 9)
        drawText(truncate(remarkLabel, 18), columns[4].x, y - 15, 'F1', 9, '0.35 0.42 0.37')
      }
      y -= rowHeight
    })

    // Footer
    drawText(`SMIS-MW School Management Information System`, MARGIN_X, 26, 'F1', 8, '0.55 0.60 0.56')
    drawText(`Page ${pageIndex + 1} of ${totalPages}`, PAGE_WIDTH - MARGIN_X - 52, 26, 'F1', 8, '0.55 0.60 0.56')

    return ops.join('\n')
  })

  const blob = buildPdfBlob(pageStreams)
  const filename = `${sanitizeFilename(assignment.subject_code || assignment.subject_name)}-${sanitizeFilename(assignment.class_level)}-${sanitizeFilename(assignment.staff_name)}-results.pdf`
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return filename
}
