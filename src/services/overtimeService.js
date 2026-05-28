import { mockOvertimeRequests } from '../data/mockData'

const STORAGE_KEY = 'smartshifts_overtime'

function readStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function writeStored(rows) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows))
}

function mergeRequests() {
  const stored = readStored()
  const mockIds = new Set(mockOvertimeRequests.map((r) => r.id))
  const merged = mockOvertimeRequests.map((m) => {
    const s = stored.find((x) => x.id === m.id)
    return s ? { ...m, ...s } : { ...m }
  })
  const extras = stored.filter((s) => !mockIds.has(s.id))
  return [...merged, ...extras]
}

/** Overtime rows: mock data plus overrides and new rows in localStorage */
export function getOvertimeRequests(filters = {}) {
  let list = mergeRequests()
  if (filters.shiftId) {
    list = list.filter((r) => r.shiftId === filters.shiftId)
  }
  if (filters.status) {
    list = list.filter((r) => r.status === filters.status)
  }
  return list.sort((a, b) => b.date.localeCompare(a.date))
}

/** Chief/HR: update status; persisted as overlay in localStorage */
export function updateOvertimeStatus(id, status) {
  const stored = readStored()
  const idx = stored.findIndex((r) => r.id === id)
  if (idx >= 0) {
    stored[idx] = { ...stored[idx], status }
  } else {
    const base = mockOvertimeRequests.find((r) => r.id === id)
    if (base) stored.push({ ...base, status })
  }
  writeStored(stored)
}

/** Shift: submit a mock request (saved to localStorage) */
export function createOvertimeRequest({ shiftId, date, hours, reason }) {
  const stored = readStored()
  const id = `ot-local-${Date.now()}`
  const row = {
    id,
    shiftId,
    date,
    hours: Number(hours),
    reason: reason || '',
    status: 'pending',
  }
  stored.push(row)
  writeStored(stored)
  return row
}
