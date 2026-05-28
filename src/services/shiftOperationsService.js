const STORAGE_KEY = 'smartshifts_duty_records'

function seedIso(daysAgo, hour, minute = 0) {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

function buildSeedDutyRecords() {
  const s1In = seedIso(2, 6, 0)
  const s1Out = seedIso(1, 21, 0) // 39h, pending
  const s2In = seedIso(8, 7, 30)
  const s2Out = seedIso(8, 23, 0) // 15.5h, approved
  const s3In = seedIso(5, 8, 0)
  const s3Out = seedIso(5, 18, 0) // 10h, approved
  const s4In = seedIso(12, 7, 0)
  const s4Out = seedIso(11, 22, 0) // 39h, rejected

  return [
    {
      id: 'seed-duty-a-pending',
      shift: 'A',
      date: toLocalDateString(new Date(s1In)),
      clockIn: s1In,
      clockOut: s1Out,
      totalHours: 39,
      overtimeHours: 27,
      status: 'pending',
    },
    {
      id: 'seed-duty-b-approved',
      shift: 'B',
      date: toLocalDateString(new Date(s2In)),
      clockIn: s2In,
      clockOut: s2Out,
      totalHours: 15.5,
      overtimeHours: 3.5,
      status: 'approved',
    },
    {
      id: 'seed-duty-c-approved',
      shift: 'C',
      date: toLocalDateString(new Date(s3In)),
      clockIn: s3In,
      clockOut: s3Out,
      totalHours: 10,
      overtimeHours: 0,
      status: 'approved',
    },
    {
      id: 'seed-duty-d-rejected',
      shift: 'D',
      date: toLocalDateString(new Date(s4In)),
      clockIn: s4In,
      clockOut: s4Out,
      totalHours: 39,
      overtimeHours: 27,
      status: 'rejected',
    },
  ]
}

function readRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const seed = buildSeedDutyRecords()
    if (!raw) {
      writeRecords(seed)
      return seed
    }
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      writeRecords(seed)
      return seed
    }
    const byId = new Map(parsed.map((r) => [r.id, r]))
    for (const seeded of seed) {
      if (!byId.has(seeded.id)) byId.set(seeded.id, seeded)
    }
    const merged = Array.from(byId.values())
    if (merged.length !== parsed.length) writeRecords(merged)
    return merged
  } catch {
    const seed = buildSeedDutyRecords()
    writeRecords(seed)
    return seed
  }
}

function writeRecords(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records))
}

/** Local calendar YYYY-MM-DD */
export function toLocalDateString(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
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

/** Milliseconds overlap of [a0,a1] with [b0,b1] */
function overlapMs(a0, a1, b0, b1) {
  const s = Math.max(a0, b0)
  const e = Math.min(a1, b1)
  return Math.max(0, e - s)
}

/** Hours of overlap between session [clockIn, end] and local calendar day `day` */
export function hoursInLocalDay(clockInIso, endIso, day) {
  const dayStart = startOfLocalDay(day).getTime()
  const dayEnd = endOfLocalDay(day).getTime()
  const ci = new Date(clockInIso).getTime()
  const co = new Date(endIso).getTime()
  return overlapMs(ci, co, dayStart, dayEnd) / 3_600_000
}

export function msToHours(ms) {
  return ms / 3_600_000
}

/** Full session length in hours (handles overnight). */
export function sessionHours(clockInIso, clockOutIso) {
  return msToHours(new Date(clockOutIso) - new Date(clockInIso))
}

/** Standard shift length for overtime threshold */
export const STANDARD_SHIFT_HOURS = 12

export function computeOvertimeFromTotal(totalHours) {
  const ot = totalHours - STANDARD_SHIFT_HOURS
  return {
    totalHours,
    overtimeHours: Math.max(0, ot),
  }
}

export function completionStatus(overtimeHours) {
  return overtimeHours > 0 ? 'pending' : 'approved'
}

export function getRecords() {
  return readRecords()
}

export function getRecordsForShift(shiftLetter) {
  return readRecords().filter((r) => r.shift === shiftLetter)
}

/** Open duty: no clockOut yet */
export function getActiveDuty(shiftLetter) {
  return (
    readRecords().find((r) => r.shift === shiftLetter && r.clockOut == null) ??
    null
  )
}

/** Completed duty rows for shift, newest clockOut first */
export function getCompletedHistory(shiftLetter, limit = 15) {
  return getRecordsForShift(shiftLetter)
    .filter((r) => r.clockOut != null)
    .sort((a, b) => new Date(b.clockOut) - new Date(a.clockOut))
    .slice(0, limit)
}

/** All completed duty rows across every shift (Chief / HR). Newest clockOut first. */
export function getAllCompletedDutyRecords() {
  return readRecords()
    .filter((r) => r.clockOut != null)
    .sort((a, b) => new Date(b.clockOut) - new Date(a.clockOut))
}

/**
 * Chief: approve or reject overtime on a duty record.
 * Only rows with status "pending" can be updated this way.
 */
export function setDutyRecordStatus(recordId, nextStatus) {
  if (nextStatus !== 'approved' && nextStatus !== 'rejected') {
    return { ok: false, error: 'invalid_status' }
  }
  const all = readRecords()
  const idx = all.findIndex((r) => r.id === recordId)
  if (idx < 0) return { ok: false, error: 'not_found' }
  const row = all[idx]
  if (row.clockOut == null) return { ok: false, error: 'incomplete' }
  if (row.status !== 'pending') {
    return { ok: false, error: 'not_pending' }
  }
  all[idx] = { ...row, status: nextStatus }
  writeRecords(all)
  return { ok: true, record: all[idx] }
}

/** Aggregate stats for Chief dashboard (all completed rows). */
export function getChiefDutyStats() {
  const rows = getAllCompletedDutyRecords()
  const pendingApprovals = rows.filter((r) => r.status === 'pending').length
  const totalOvertimeHours = rows.reduce(
    (sum, r) => sum + (Number(r.overtimeHours) || 0),
    0,
  )
  return {
    totalDutyRecords: rows.length,
    pendingApprovals,
    totalOvertimeHours: Math.round(totalOvertimeHours * 1000) / 1000,
  }
}

export function startDuty(shiftLetter) {
  if (getActiveDuty(shiftLetter)) {
    return { ok: false, error: 'already_on' }
  }
  const clockIn = new Date().toISOString()
  const date = toLocalDateString(new Date(clockIn))
  const id = `duty-${Date.now()}`
  const record = {
    id,
    shift: shiftLetter,
    date,
    clockIn,
    clockOut: null,
    totalHours: null,
    overtimeHours: null,
    status: null,
  }
  const all = readRecords()
  all.push(record)
  writeRecords(all)
  return { ok: true, record }
}

export function endDuty(shiftLetter) {
  const all = readRecords()
  const idx = all.findIndex((r) => r.shift === shiftLetter && r.clockOut == null)
  if (idx < 0) return { ok: false, error: 'not_on' }

  const active = all[idx]
  const clockOut = new Date().toISOString()
  const totalHours = sessionHours(active.clockIn, clockOut)
  const { overtimeHours } = computeOvertimeFromTotal(totalHours)
  const status = completionStatus(overtimeHours)

  const updated = {
    ...active,
    clockOut,
    totalHours: Math.round(totalHours * 1000) / 1000,
    overtimeHours: Math.round(overtimeHours * 1000) / 1000,
    status,
  }
  all[idx] = updated
  writeRecords(all)
  return { ok: true, record: updated }
}

const now = () => new Date()

/** Hours worked during local "today" for an in-progress or completed session */
export function todaySessionHours(clockInIso, endIso) {
  return hoursInLocalDay(clockInIso, endIso, now())
}

/**
 * Sum of overtimeHours for completed duties whose clock-out falls on local today.
 */
export function todayCompletedOvertimeSum(shiftLetter) {
  const todayStr = toLocalDateString(now())
  return getRecordsForShift(shiftLetter)
    .filter((r) => r.clockOut != null)
    .filter((r) => toLocalDateString(new Date(r.clockOut)) === todayStr)
    .reduce((acc, r) => acc + (r.overtimeHours ?? 0), 0)
}

/** Hours worked on local calendar `ref` day (overlap), including open duty ended at `ref`. */
export function todayWorkedHoursTotal(shiftLetter, ref = new Date()) {
  const endIso = ref.toISOString()
  let sum = 0
  for (const r of getRecordsForShift(shiftLetter)) {
    const out = r.clockOut ?? endIso
    sum += hoursInLocalDay(r.clockIn, out, ref)
  }
  return sum
}

/**
 * Live session stats for active duty (for dashboard).
 */
export function getLiveDutyStats(shiftLetter) {
  const active = getActiveDuty(shiftLetter)
  const ref = now()
  const endIso = ref.toISOString()
  const todayH = todayWorkedHoursTotal(shiftLetter, ref)
  const closedOtToday = todayCompletedOvertimeSum(shiftLetter)

  if (!active) {
    return {
      dutyOn: false,
      todayHours: Math.round(todayH * 100) / 100,
      todayOvertimeDisplay: Math.round(closedOtToday * 100) / 100,
    }
  }

  const sessionTotal = sessionHours(active.clockIn, endIso)
  const { overtimeHours: sessionOt } = computeOvertimeFromTotal(sessionTotal)

  return {
    dutyOn: true,
    active,
    sessionHoursTotal: Math.round(sessionTotal * 100) / 100,
    todayHours: Math.round(todayH * 100) / 100,
    todayOvertimeDisplay:
      Math.round((sessionOt + closedOtToday) * 100) / 100,
    projectedSessionOvertime: Math.round(sessionOt * 100) / 100,
  }
}
