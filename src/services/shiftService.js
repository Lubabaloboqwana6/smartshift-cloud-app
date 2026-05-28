import { shifts } from '../data/mockData'

const STORAGE_KEY = 'smartshifts_shift_notes'

function readNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

/** All shifts (mock) */
export function getShifts() {
  return [...shifts]
}

/** One shift by id (A–D) */
export function getShiftById(shiftId) {
  return shifts.find((s) => s.id === shiftId) ?? null
}

/** Optional per-shift notes stored in localStorage (demo persistence) */
export function getShiftNotes(shiftId) {
  return readNotes()[shiftId] ?? ''
}

export function setShiftNotes(shiftId, text) {
  const all = readNotes()
  all[shiftId] = text
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
}
