import {
  getAllCompletedDutyRecords,
  toLocalDateString,
} from './shiftOperationsService'

export { toLocalDateString }
import { getApprovedFirefighterDutyRecords } from './firefighterService'

/** HR: only completed duty rows approved by Chief (or auto-approved with no OT). */
export function getApprovedDutyRecords() {
  return getAllCompletedDutyRecords().filter((r) => r.status === 'approved')
}

function startOfLocalDay(d) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

function endOfLocalDay(d) {
  const x = new Date(d)
  x.setHours(23, 59, 59, 999)
  return x
}

/** Include record if clock-out falls within [start, end] inclusive (local time). */
export function filterByClockOutInRange(records, start, end) {
  const s = startOfLocalDay(start).getTime()
  const e = endOfLocalDay(end).getTime()
  return records.filter((r) => {
    const t = new Date(r.clockOut).getTime()
    return t >= s && t <= e
  })
}

/** Current local Monday 00:00 through Sunday 23:59:59 for the week containing `ref`. */
export function getLocalWeekRangeContaining(ref = new Date()) {
  const d = new Date(ref)
  const day = d.getDay()
  const monday = new Date(d)
  monday.setDate(d.getDate() - ((day + 6) % 7))
  monday.setHours(0, 0, 0, 0)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)
  sunday.setHours(23, 59, 59, 999)
  return { start: monday, end: sunday }
}

export function getLocalMonthRange(year, monthIndex0) {
  const start = new Date(year, monthIndex0, 1)
  const end = new Date(year, monthIndex0 + 1, 0, 23, 59, 59, 999)
  return { start, end }
}

/** Parse `YYYY-MM` from month input. */
export function parseMonthInput(ym) {
  const [y, m] = ym.split('-').map((x) => parseInt(x, 10))
  if (!y || !m) return null
  return getLocalMonthRange(y, m - 1)
}

/**
 * Shared period range for Weekly / Monthly (same logic as HR dashboard).
 * @returns {{ start: Date, end: Date, label: string }}
 */
export function computePeriodRange(periodMode, weekFrom, weekTo, monthStr) {
  if (periodMode === 'weekly') {
    return {
      start: new Date(weekFrom + 'T00:00:00'),
      end: new Date(weekTo + 'T23:59:59'),
      label: `${weekFrom} → ${weekTo}`,
    }
  }
  const parsed = parseMonthInput(monthStr)
  if (!parsed) {
    const d = new Date()
    const r = getLocalMonthRange(d.getFullYear(), d.getMonth())
    return {
      start: r.start,
      end: r.end,
      label: 'Invalid month',
    }
  }
  const y = parsed.start.getFullYear()
  const m = String(parsed.start.getMonth() + 1).padStart(2, '0')
  return {
    start: parsed.start,
    end: parsed.end,
    label: `${y}-${m} (calendar month)`,
  }
}

/**
 * Group approved firefighter sessions by person for HR.
 * @param {Array<{ firefighterId: string, firefighterName?: string, overtimeHours?: number }>} records
 */
export function aggregatePerFirefighter(records) {
  const map = new Map()
  for (const r of records) {
    const id = r.firefighterId
    if (!id) continue
    if (!map.has(id)) {
      map.set(id, {
        firefighterId: id,
        firefighterName: r.firefighterName ?? id,
        shiftsWorked: 0,
        overtimeHours: 0,
      })
    }
    const row = map.get(id)
    row.shiftsWorked += 1
    row.overtimeHours += Number(r.overtimeHours) || 0
    if (r.firefighterName) row.firefighterName = r.firefighterName
  }
  return Array.from(map.values()).sort((a, b) =>
    a.firefighterName.localeCompare(b.firefighterName, undefined, {
      sensitivity: 'base',
    }),
  )
}

export function aggregatePerShift(records, shiftIds) {
  const map = Object.fromEntries(
    shiftIds.map((id) => [
      id,
      { shiftId: id, shiftsWorked: 0, overtimeHours: 0 },
    ]),
  )
  for (const r of records) {
    const id = r.shift
    if (!map[id]) {
      map[id] = { shiftId: id, shiftsWorked: 0, overtimeHours: 0 }
    }
    map[id].shiftsWorked += 1
    map[id].overtimeHours += Number(r.overtimeHours) || 0
  }
  return shiftIds.map((id) => map[id] ?? { shiftId: id, shiftsWorked: 0, overtimeHours: 0 })
}

export function totalsFromRecords(records) {
  const totalShifts = records.length
  const totalOvertimeHours = records.reduce(
    (sum, r) => sum + (Number(r.overtimeHours) || 0),
    0,
  )
  return {
    totalShifts,
    totalOvertimeHours: Math.round(totalOvertimeHours * 1000) / 1000,
  }
}

function csvEscape(v) {
  if (v == null) return ''
  const s = String(v)
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export function approvedRecordsToCsv(rows) {
  const headers = [
    'id',
    'shift',
    'date',
    'clockIn',
    'clockOut',
    'totalHours',
    'overtimeHours',
    'status',
  ]
  const lines = [headers.join(',')]
  for (const r of rows) {
    const vals = headers.map((h) => csvEscape(r[h]))
    lines.push(vals.join(','))
  }
  return lines.join('\r\n')
}

/** HR export: approved firefighter sessions (includes firefighterName). */
export function approvedFirefighterRecordsToCsv(rows) {
  const headers = [
    'firefighterName',
    'firefighterId',
    'shift',
    'date',
    'clockIn',
    'clockOut',
    'totalHours',
    'overtimeHours',
    'status',
  ]
  const lines = [headers.join(',')]
  for (const r of rows) {
    const date =
      r.date ?? toLocalDateString(new Date(r.clockIn))
    const line = [
      csvEscape(r.firefighterName),
      csvEscape(r.firefighterId),
      csvEscape(r.shift),
      csvEscape(date),
      csvEscape(r.clockIn),
      csvEscape(r.clockOut),
      csvEscape(r.totalHours),
      csvEscape(r.overtimeHours),
      csvEscape(r.status),
    ]
    lines.push(line.join(','))
  }
  return lines.join('\r\n')
}

/** Re-export for HR period filtering (approved firefighter rows only). */
export { getApprovedFirefighterDutyRecords }

export function downloadTextFile(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  a.click()
  URL.revokeObjectURL(url)
}

export function formatDateInputValue(d) {
  return toLocalDateString(d)
}
