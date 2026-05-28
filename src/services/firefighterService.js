import {
  completionStatus,
  computeOvertimeFromTotal,
  hoursInLocalDay,
  sessionHours,
} from './shiftOperationsService'

const STORAGE_KEY = 'smartshifts_firefighters'
const HISTORY_KEY = 'smartshifts_firefighter_duty_history'

/** Default roster when storage is empty or invalid (merged on first read). */
const SEED_FIREFIGHTERS = [
  { id: 'f1', name: 'John Doe', shift: 'A' },
  { id: 'f2', name: 'Jane Smith', shift: 'A' },
  { id: 'f3', name: 'Mike Brown', shift: 'B' },
  { id: 'f4', name: 'Alex Rivera', shift: 'B' },
  { id: 'f5', name: 'Sam Lee', shift: 'C' },
  { id: 'f6', name: 'Taylor Kim', shift: 'C' },
  { id: 'f7', name: 'Jordan Patel', shift: 'D' },
  { id: 'f8', name: 'Casey Nguyen', shift: 'D' },
]

function writeAll(rows) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows))
}

function readAllRaw() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

/**
 * Reads firefighters from localStorage. Seeds SEED_FIREFIGHTERS once if missing/empty/invalid.
 */
function readAll() {
  const rows = readAllRaw()
  if (!rows || rows.length === 0) {
    writeAll(SEED_FIREFIGHTERS)
    return SEED_FIREFIGHTERS.map((r) => ({ ...r }))
  }
  return rows.map((r) => ({ ...r }))
}

/**
 * @returns {{ id: string, name: string, shift: string, dutyOn: boolean, dutyClockIn: string | null }}
 */
function normalizeFirefighter(record) {
  const dutyOn =
    Boolean(record.dutyOn) ||
    record.status === 'ON' ||
    record.status === 'on'
  return {
    ...record,
    dutyOn,
    dutyClockIn: dutyOn ? record.dutyClockIn ?? null : null,
  }
}

function round3(n) {
  return Math.round(n * 1000) / 1000
}

function seedIso(daysAgo, hour, minute = 0) {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

function buildSeedFirefighterDutyHistory() {
  const a1In = seedIso(2, 6, 0)
  const a1Out = seedIso(1, 20, 30) // 38.5h pending
  const a2In = seedIso(1, 6, 0)
  const a2Out = seedIso(1, 16, 0) // 10h approved
  const b1In = seedIso(7, 7, 0)
  const b1Out = seedIso(6, 22, 30) // 39.5h approved
  const c1In = seedIso(4, 8, 0)
  const c1Out = seedIso(4, 18, 30) // 10.5h approved
  const d1In = seedIso(10, 7, 0)
  const d1Out = seedIso(9, 22, 0) // 39h rejected

  return [
    {
      id: 'seed-ffd-f1-pending',
      firefighterId: 'f1',
      firefighterName: 'John Doe',
      shift: 'A',
      clockIn: a1In,
      clockOut: a1Out,
      totalHours: 38.5,
      overtimeHours: 26.5,
      status: 'pending',
    },
    {
      id: 'seed-ffd-f2-approved',
      firefighterId: 'f2',
      firefighterName: 'Jane Smith',
      shift: 'A',
      clockIn: a2In,
      clockOut: a2Out,
      totalHours: 10,
      overtimeHours: 0,
      status: 'approved',
    },
    {
      id: 'seed-ffd-f3-approved',
      firefighterId: 'f3',
      firefighterName: 'Mike Brown',
      shift: 'B',
      clockIn: b1In,
      clockOut: b1Out,
      totalHours: 39.5,
      overtimeHours: 27.5,
      status: 'approved',
    },
    {
      id: 'seed-ffd-f5-approved',
      firefighterId: 'f5',
      firefighterName: 'Sam Lee',
      shift: 'C',
      clockIn: c1In,
      clockOut: c1Out,
      totalHours: 10.5,
      overtimeHours: 0,
      status: 'approved',
    },
    {
      id: 'seed-ffd-f7-rejected',
      firefighterId: 'f7',
      firefighterName: 'Jordan Patel',
      shift: 'D',
      clockIn: d1In,
      clockOut: d1Out,
      totalHours: 39,
      overtimeHours: 27,
      status: 'rejected',
    },
  ]
}

function readHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    const seed = buildSeedFirefighterDutyHistory()
    if (!raw) {
      writeHistory(seed)
      return seed
    }
    const p = JSON.parse(raw)
    if (!Array.isArray(p)) {
      writeHistory(seed)
      return seed
    }
    const byId = new Map(p.map((r) => [r.id, r]))
    for (const seeded of seed) {
      if (!byId.has(seeded.id)) byId.set(seeded.id, seeded)
    }
    const merged = Array.from(byId.values())
    if (merged.length !== p.length) writeHistory(merged)
    return merged
  } catch {
    const seed = buildSeedFirefighterDutyHistory()
    writeHistory(seed)
    return seed
  }
}

function writeHistory(rows) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(rows))
}

function appendDutyHistory(record) {
  const rows = readHistory()
  rows.push(record)
  writeHistory(rows)
}

/**
 * Completed per-firefighter duty sessions for this shift team, newest clock-out first.
 */
export function getRecentFirefighterDutyHistory(shiftLetter, limit = 20) {
  if (!shiftLetter) return []
  return getAllFirefighterDutyHistoryForShift(shiftLetter).slice(0, limit)
}

/**
 * All completed sessions for a shift (Chief / full history). Newest clock-out first.
 */
export function getAllFirefighterDutyHistoryForShift(shiftLetter) {
  if (!shiftLetter) return []
  return readHistory()
    .filter((r) => r.shift === shiftLetter)
    .sort((a, b) => new Date(b.clockOut) - new Date(a.clockOut))
}

/** HR: all completed sessions with Chief-approved overtime (or auto-approved). */
export function getApprovedFirefighterDutyRecords() {
  return readHistory().filter((r) => r.status === 'approved')
}

/**
 * Chief: approve or reject overtime on a completed firefighter duty row.
 */
export function setFirefighterDutyRecordStatus(recordId, nextStatus) {
  if (nextStatus !== 'approved' && nextStatus !== 'rejected') {
    return { ok: false, error: 'invalid_status' }
  }
  const rows = readHistory()
  const idx = rows.findIndex((r) => r.id === recordId)
  if (idx < 0) return { ok: false, error: 'not_found' }
  if (rows[idx].status !== 'pending') {
    return { ok: false, error: 'not_pending' }
  }
  rows[idx] = { ...rows[idx], status: nextStatus }
  writeHistory(rows)
  return { ok: true, record: rows[idx] }
}

/**
 * Aggregated live stats for the shift team based on per-firefighter duty (not team-level duty rows).
 */
export function getPersonnelDutySummaryForShift(shiftLetter) {
  const roster = getFirefightersByShift(shiftLetter)
  const onDuty = roster.filter((f) => f.dutyOn && f.dutyClockIn)
  const now = new Date()
  const endIso = now.toISOString()
  let todayHours = 0
  let projectedSessionOvertimeSum = 0
  for (const f of onDuty) {
    if (!f.dutyClockIn) continue
    todayHours += hoursInLocalDay(f.dutyClockIn, endIso, now)
    const sess = sessionHours(f.dutyClockIn, endIso)
    projectedSessionOvertimeSum += computeOvertimeFromTotal(sess).overtimeHours
  }
  return {
    onDutyCount: roster.filter((f) => f.dutyOn).length,
    rosterCount: roster.length,
    todayHours: round3(todayHours),
    projectedSessionOvertime: round3(projectedSessionOvertimeSum),
    anyOnDuty: onDuty.length > 0,
  }
}

/**
 * @param {string} shift - Shift letter e.g. "A" | "B" | "C" | "D"
 */
export function getFirefightersByShift(shift) {
  if (!shift) return []
  return readAll()
    .filter((r) => r.shift === shift)
    .map(normalizeFirefighter)
}

/**
 * @param {string} id
 */
export function getFirefighterById(id) {
  if (!id) return null
  const row = readAll().find((r) => r.id === id)
  return row ? normalizeFirefighter(row) : null
}

export function startFirefighterShift(firefighterId) {
  const all = readAll()
  const idx = all.findIndex((f) => f.id === firefighterId)
  if (idx < 0) return { ok: false, error: 'not_found' }
  const cur = normalizeFirefighter(all[idx])
  if (cur.dutyOn) return { ok: false, error: 'already_on' }
  const next = {
    ...all[idx],
    dutyOn: true,
    dutyClockIn: new Date().toISOString(),
    status: 'ON',
  }
  all[idx] = next
  writeAll(all)
  return { ok: true, record: normalizeFirefighter(next) }
}

export function endFirefighterShift(firefighterId) {
  const all = readAll()
  const idx = all.findIndex((f) => f.id === firefighterId)
  if (idx < 0) return { ok: false, error: 'not_found' }
  const cur = normalizeFirefighter(all[idx])
  if (!cur.dutyOn || !cur.dutyClockIn) return { ok: false, error: 'not_on' }

  const clockOut = new Date().toISOString()
  const totalHoursRaw = sessionHours(cur.dutyClockIn, clockOut)
  const { overtimeHours } = computeOvertimeFromTotal(totalHoursRaw)
  const status = completionStatus(overtimeHours)
  const row = all[idx]

  /**
   * Completed duty record (per firefighter session). Stored in smartshifts_firefighter_duty_history.
   * @type {{
   *   id: string,
   *   firefighterId: string,
   *   firefighterName: string,
   *   shift: string,
   *   clockIn: string,
   *   clockOut: string,
   *   totalHours: number,
   *   overtimeHours: number,
   *   status: 'pending' | 'approved'
   * }}
   */
  const dutyRecord = {
    id: `ffd-${Date.now()}-${firefighterId}`,
    firefighterId,
    firefighterName: row.name ?? 'Unknown',
    shift: row.shift,
    clockIn: cur.dutyClockIn,
    clockOut,
    totalHours: round3(totalHoursRaw),
    overtimeHours: round3(overtimeHours),
    status,
  }
  appendDutyHistory(dutyRecord)

  const next = {
    ...row,
    dutyOn: false,
    dutyClockIn: null,
    status: 'OFF',
  }
  all[idx] = next
  writeAll(all)
  return { ok: true, record: normalizeFirefighter(next) }
}
