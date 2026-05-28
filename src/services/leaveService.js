const STORAGE_KEY = 'smartshifts_leave_applications'

function seedIsoDate(daysFromToday) {
  const d = new Date()
  d.setDate(d.getDate() + daysFromToday)
  return d.toISOString().slice(0, 10)
}

function buildSeedLeaveApplications() {
  return [
    {
      id: 'leave-1',
      shiftId: 'A',
      firefighterId: 'f1',
      firefighterName: 'John Doe',
      startDate: seedIsoDate(2),
      endDate: seedIsoDate(3),
      reason: 'Family commitment',
      status: 'pending',
      declineReason: '',
      createdAt: new Date().toISOString(),
      reviewedAt: null,
    },
    {
      id: 'leave-2',
      shiftId: 'B',
      firefighterId: 'f3',
      firefighterName: 'Mike Brown',
      startDate: seedIsoDate(5),
      endDate: seedIsoDate(5),
      reason: 'Medical appointment',
      status: 'approved',
      declineReason: '',
      createdAt: new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
    },
  ]
}

function writeAll(rows) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows))
}

function readAll() {
  const seed = buildSeedLeaveApplications()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      writeAll(seed)
      return seed
    }
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      writeAll(seed)
      return seed
    }
    const byId = new Map(parsed.map((r) => [r.id, r]))
    for (const seeded of seed) {
      if (!byId.has(seeded.id)) byId.set(seeded.id, seeded)
    }
    const merged = Array.from(byId.values())
    if (merged.length !== parsed.length) writeAll(merged)
    return merged
  } catch {
    writeAll(seed)
    return seed
  }
}

export function getLeaveApplications({ shiftId, status } = {}) {
  let rows = readAll()
  if (shiftId) rows = rows.filter((r) => r.shiftId === shiftId)
  if (status) rows = rows.filter((r) => r.status === status)
  return rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

export function createLeaveApplication({
  shiftId,
  firefighterId,
  firefighterName,
  startDate,
  endDate,
  reason,
}) {
  if (!shiftId || !firefighterId || !firefighterName) {
    return { ok: false, error: 'missing_firefighter' }
  }
  if (!startDate || !endDate) return { ok: false, error: 'missing_dates' }
  if (new Date(startDate) > new Date(endDate)) {
    return { ok: false, error: 'invalid_date_range' }
  }
  const row = {
    id: `leave-${Date.now()}-${firefighterId}`,
    shiftId,
    firefighterId,
    firefighterName,
    startDate,
    endDate,
    reason: (reason ?? '').trim(),
    status: 'pending',
    declineReason: '',
    createdAt: new Date().toISOString(),
    reviewedAt: null,
  }
  const rows = readAll()
  rows.push(row)
  writeAll(rows)
  return { ok: true, record: row }
}

export function updateLeaveApplicationStatus(
  leaveId,
  nextStatus,
  { declineReason } = {},
) {
  if (nextStatus !== 'approved' && nextStatus !== 'rejected') {
    return { ok: false, error: 'invalid_status' }
  }
  const rows = readAll()
  const idx = rows.findIndex((r) => r.id === leaveId)
  if (idx < 0) return { ok: false, error: 'not_found' }
  if (rows[idx].status !== 'pending') return { ok: false, error: 'not_pending' }

  const trimmedDeclineReason = (declineReason ?? '').trim()
  if (nextStatus === 'rejected' && !trimmedDeclineReason) {
    return { ok: false, error: 'missing_decline_reason' }
  }

  rows[idx] = {
    ...rows[idx],
    status: nextStatus,
    declineReason: nextStatus === 'rejected' ? trimmedDeclineReason : '',
    reviewedAt: new Date().toISOString(),
  }
  writeAll(rows)
  return { ok: true, record: rows[idx] }
}
