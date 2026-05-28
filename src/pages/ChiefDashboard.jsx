import { useMemo, useState } from 'react'
import Navbar from '../components/Navbar'
import ReportingPeriodControls from '../components/ReportingPeriodControls'
import Sidebar from '../components/Sidebar'
import {
  getAllFirefighterDutyHistoryForShift,
  setFirefighterDutyRecordStatus,
} from '../services/firefighterService'
import {
  computePeriodRange,
  filterByClockOutInRange,
  formatDateInputValue,
  getLocalWeekRangeContaining,
} from '../services/hrReportingService'
import { getShifts } from '../services/shiftService'
import {
  getAllCompletedDutyRecords,
  setDutyRecordStatus,
  toLocalDateString,
} from '../services/shiftOperationsService'
import {
  getOvertimeRequests,
  updateOvertimeStatus,
} from '../services/overtimeService'
import {
  getLeaveApplications,
  updateLeaveApplicationStatus,
} from '../services/leaveService'

function shiftDisplayName(shiftId, roster) {
  const s = roster.find((x) => x.id === shiftId)
  return s?.name ?? `Shift ${shiftId}`
}

function statusBadgeClass(status) {
  if (status === 'approved') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
  if (status === 'pending') return 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
  if (status === 'rejected') return 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
  return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
}

function formatHours(h) {
  if (h == null || Number.isNaN(h)) return '—'
  return `${Number(h).toFixed(2)} h`
}

function formatLocalTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

export default function ChiefDashboard() {
  const [tick, setTick] = useState(0)
  const [pendingOnly, setPendingOnly] = useState(false)
  const [shiftFilter, setShiftFilter] = useState('all')
  /** Selected shift card: drives firefighter table + syncs shift filter */
  const [selectedShiftCard, setSelectedShiftCard] = useState(null)
  const [leaveDeclineReasons, setLeaveDeclineReasons] = useState({})
  const [leaveFlash, setLeaveFlash] = useState(null)

  const defWeek = useMemo(() => getLocalWeekRangeContaining(), [])
  const [periodMode, setPeriodMode] = useState('weekly')
  const [weekFrom, setWeekFrom] = useState(() => formatDateInputValue(defWeek.start))
  const [weekTo, setWeekTo] = useState(() => formatDateInputValue(defWeek.end))
  const [monthStr, setMonthStr] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })

  const periodRange = useMemo(
    () => computePeriodRange(periodMode, weekFrom, weekTo, monthStr),
    [periodMode, weekFrom, weekTo, monthStr],
  )

  const allRows = useMemo(() => {
    void tick
    return getAllCompletedDutyRecords()
  }, [tick])

  /** Same rule as HR: sessions count when clock-out falls in the range. */
  const teamRowsInPeriod = useMemo(
    () =>
      filterByClockOutInRange(allRows, periodRange.start, periodRange.end),
    [allRows, periodRange],
  )

  const stats = useMemo(() => {
    const pendingApprovals = teamRowsInPeriod.filter((r) => r.status === 'pending')
      .length
    const totalOvertimeHours = teamRowsInPeriod.reduce(
      (sum, r) => sum + (Number(r.overtimeHours) || 0),
      0,
    )
    return {
      totalDutyRecords: teamRowsInPeriod.length,
      pendingApprovals,
      totalOvertimeHours: Math.round(totalOvertimeHours * 1000) / 1000,
    }
  }, [teamRowsInPeriod])

  const filteredRows = useMemo(() => {
    return teamRowsInPeriod.filter((r) => {
      if (pendingOnly && r.status !== 'pending') return false
      if (shiftFilter !== 'all' && r.shift !== shiftFilter) return false
      return true
    })
  }, [teamRowsInPeriod, pendingOnly, shiftFilter])

  const ffRowsForShift = useMemo(() => {
    if (!selectedShiftCard) return []
    void tick
    return getAllFirefighterDutyHistoryForShift(selectedShiftCard)
  }, [selectedShiftCard, tick])

  const ffRowsInPeriod = useMemo(
    () =>
      filterByClockOutInRange(ffRowsForShift, periodRange.start, periodRange.end),
    [ffRowsForShift, periodRange],
  )

  const filteredFfRows = useMemo(() => {
    return ffRowsInPeriod.filter((r) => {
      if (pendingOnly && r.status !== 'pending') return false
      return true
    })
  }, [ffRowsInPeriod, pendingOnly])

  function applyThisWeek() {
    const { start, end } = getLocalWeekRangeContaining()
    setWeekFrom(formatDateInputValue(start))
    setWeekTo(formatDateInputValue(end))
  }

  function refresh() {
    setTick((t) => t + 1)
  }

  function handleApproval(recordId, nextStatus) {
    const res = setDutyRecordStatus(recordId, nextStatus)
    if (res.ok) refresh()
  }

  function handleFirefighterApproval(recordId, nextStatus) {
    const res = setFirefighterDutyRecordStatus(recordId, nextStatus)
    if (res.ok) refresh()
  }

  function handleShiftCardClick(shiftId) {
    setSelectedShiftCard((prev) => {
      if (prev === shiftId) {
        setShiftFilter('all')
        return null
      }
      setShiftFilter(shiftId)
      return shiftId
    })
  }

  const roster = getShifts()
  const overtimeRowsInPeriod = useMemo(() => {
    void tick
    const rows = getOvertimeRequests()
    const s = periodRange.start.getTime()
    const e = periodRange.end.getTime()
    return rows.filter((r) => {
      const t = new Date(`${r.date}T12:00:00`).getTime()
      if (Number.isNaN(t)) return false
      if (t < s || t > e) return false
      if (shiftFilter !== 'all' && r.shiftId !== shiftFilter) return false
      if (pendingOnly && r.status !== 'pending') return false
      return true
    })
  }, [periodRange, shiftFilter, pendingOnly, tick])

  function handleOvertimeApproval(requestId, nextStatus) {
    updateOvertimeStatus(requestId, nextStatus)
    refresh()
  }

  const leaveRowsInPeriod = useMemo(() => {
    void tick
    const rows = getLeaveApplications()
    const s = periodRange.start.getTime()
    const e = periodRange.end.getTime()
    return rows.filter((r) => {
      const t = new Date(`${r.startDate}T12:00:00`).getTime()
      if (Number.isNaN(t)) return false
      if (t < s || t > e) return false
      if (shiftFilter !== 'all' && r.shiftId !== shiftFilter) return false
      if (pendingOnly && r.status !== 'pending') return false
      return true
    })
  }, [periodRange, shiftFilter, pendingOnly, tick])

  function handleLeaveApproval(leaveId, nextStatus) {
    const declineReason = leaveDeclineReasons[leaveId] ?? ''
    const res = updateLeaveApplicationStatus(leaveId, nextStatus, { declineReason })
    if (!res.ok) {
      setLeaveFlash(
        res.error === 'missing_decline_reason'
          ? 'A decline reason is required when rejecting leave.'
          : 'Could not update leave status.',
      )
      return
    }
    setLeaveFlash(null)
    setLeaveDeclineReasons((prev) => ({ ...prev, [leaveId]: '' }))
    refresh()
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Navbar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 overflow-auto p-4 lg:p-8">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Chief dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Click a shift card to review each firefighter&apos;s duty sessions for
            that team. Team-wide duty rows are listed below. Use{' '}
            <strong>Weekly</strong> / <strong>Monthly</strong> to match HR reporting
            (clock-out date in range). All data is from localStorage.
          </p>

          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Review period
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {periodRange.label} · filters by <strong>clock out</strong> (local), same
              as HR and Shift dashboards.
            </p>
            <div className="mt-4">
              <ReportingPeriodControls
                idPrefix="chief"
                periodMode={periodMode}
                onPeriodModeChange={setPeriodMode}
                weekFrom={weekFrom}
                weekTo={weekTo}
                onWeekFromChange={setWeekFrom}
                onWeekToChange={setWeekTo}
                monthStr={monthStr}
                onMonthStrChange={setMonthStr}
                onThisWeek={applyThisWeek}
              />
            </div>
          </section>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Total duty records
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {stats.totalDutyRecords}
              </p>
              <p className="mt-1 text-xs text-slate-500">Team-level rows in period</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Pending approvals
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                {stats.pendingApprovals}
              </p>
              <p className="mt-1 text-xs text-slate-500">Pending in selected period</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Total overtime hours
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {formatHours(stats.totalOvertimeHours)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Sum in period (team-level)</p>
            </div>
          </div>

          <div className="mt-6">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Shifts
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {roster.map((s) => {
                const selected = selectedShiftCard === s.id
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleShiftCardClick(s.id)}
                    className={`rounded-xl border bg-white p-4 text-left transition dark:bg-slate-900 ${
                      selected
                        ? 'border-indigo-500 ring-2 ring-indigo-500/30 dark:border-indigo-400'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600'
                    }`}
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {s.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{s.lead}</p>
                    <p className="mt-2 text-xs text-indigo-600 dark:text-indigo-400">
                      {selected ? 'Selected · showing roster duty' : 'View firefighter duty'}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-700">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {selectedShiftCard
                  ? `${shiftDisplayName(selectedShiftCard, roster)} — firefighter duty sessions`
                  : 'Firefighter duty sessions'}
              </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {selectedShiftCard
                  ? `Matches Shift dashboard history for Shift ${selectedShiftCard}. Filtered by clock-out in the review period above.`
                  : 'Select a shift card above to load each firefighter’s completed sessions (Duty OFF) for that shift.'}
              </p>
            </div>
            {!selectedShiftCard ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">
                No shift selected. Click <strong>Shift A</strong>, <strong>B</strong>,{' '}
                <strong>C</strong>, or <strong>D</strong> to see firefighter-level duty
                records.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/80">
                    <tr>
                      <th className="px-5 py-3">Firefighter</th>
                      <th className="px-5 py-3">Shift</th>
                      <th className="px-5 py-3">Date (start)</th>
                      <th className="px-5 py-3">Clock in</th>
                      <th className="px-5 py-3">Clock out</th>
                      <th className="px-5 py-3">Hours</th>
                      <th className="px-5 py-3">OT</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {filteredFfRows.length === 0 && (
                      <tr>
                        <td
                          colSpan={9}
                          className="px-5 py-8 text-center text-slate-500"
                        >
                          No firefighter sessions match the filters, or none completed
                          yet for this shift.
                        </td>
                      </tr>
                    )}
                    {filteredFfRows.map((r) => (
                      <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                        <td className="px-5 py-3 font-medium">
                          {r.firefighterName ?? r.firefighterId}
                        </td>
                        <td className="px-5 py-3">Shift {r.shift}</td>
                        <td className="px-5 py-3">
                          {toLocalDateString(new Date(r.clockIn))}
                        </td>
                        <td className="px-5 py-3">{formatLocalTime(r.clockIn)}</td>
                        <td className="px-5 py-3">{formatLocalTime(r.clockOut)}</td>
                        <td className="px-5 py-3 tabular-nums">{formatHours(r.totalHours)}</td>
                        <td className="px-5 py-3 tabular-nums">{formatHours(r.overtimeHours)}</td>
                        <td className="px-5 py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(r.status)}`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          {r.status === 'pending' ? (
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => handleFirefighterApproval(r.id, 'approved')}
                                className="rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleFirefighterApproval(r.id, 'rejected')}
                                className="rounded bg-slate-200 px-2 py-1 text-xs font-medium text-slate-800 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-700 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Team-wide duty sessions
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Showing {filteredRows.length} of {teamRowsInPeriod.length} in period
                  (clock-out) · shift-level Start/End
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={pendingOnly}
                    onChange={(e) => setPendingOnly(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600"
                  />
                  Pending only
                </label>
                <div className="flex items-center gap-2">
                  <label htmlFor="chief-shift" className="text-xs font-medium text-slate-500">
                    Shift
                  </label>
                  <select
                    id="chief-shift"
                    value={shiftFilter}
                    onChange={(e) => {
                      const v = e.target.value
                      setShiftFilter(v)
                      setSelectedShiftCard(v === 'all' ? null : v)
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="all">All shifts</option>
                    <option value="A">Shift A</option>
                    <option value="B">Shift B</option>
                    <option value="C">Shift C</option>
                    <option value="D">Shift D</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/80">
                  <tr>
                    <th className="px-5 py-3">Shift</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Hours worked</th>
                    <th className="px-5 py-3">Overtime</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {filteredRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-8 text-center text-slate-500"
                      >
                        No team-level records match the filters.
                      </td>
                    </tr>
                  )}
                  {filteredRows.map((r) => (
                    <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                      <td className="px-5 py-3 font-medium">
                        {shiftDisplayName(r.shift, roster)}
                      </td>
                      <td className="px-5 py-3">{r.date}</td>
                      <td className="px-5 py-3 tabular-nums">{formatHours(r.totalHours)}</td>
                      <td className="px-5 py-3 tabular-nums">{formatHours(r.overtimeHours)}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(r.status)}`}
                        >
                          {r.status ?? '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        {r.status === 'pending' ? (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleApproval(r.id, 'approved')}
                              className="rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApproval(r.id, 'rejected')}
                              className="rounded bg-slate-200 px-2 py-1 text-xs font-medium text-slate-800 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-700">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Shift overtime requests (mock)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Logged from Shift dashboard. Filtered by period and shift; approve/reject
                here without changing duty-session logic.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/80">
                  <tr>
                    <th className="px-5 py-3">Shift</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Hours</th>
                    <th className="px-5 py-3">Reason</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {overtimeRowsInPeriod.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                        No overtime requests match the current filters.
                      </td>
                    </tr>
                  )}
                  {overtimeRowsInPeriod.map((r) => (
                    <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                      <td className="px-5 py-3 font-medium">
                        {shiftDisplayName(r.shiftId, roster)}
                      </td>
                      <td className="px-5 py-3">{r.date}</td>
                      <td className="px-5 py-3 tabular-nums">{formatHours(r.hours)}</td>
                      <td className="px-5 py-3">{r.reason || '—'}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(r.status)}`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        {r.status === 'pending' ? (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleOvertimeApproval(r.id, 'approved')}
                              className="rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOvertimeApproval(r.id, 'rejected')}
                              className="rounded bg-slate-200 px-2 py-1 text-xs font-medium text-slate-800 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-700">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Leave applications
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Review firefighter leave requests. Rejections require a reason.
              </p>
              {leaveFlash && (
                <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-100">
                  {leaveFlash}
                </p>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/80">
                  <tr>
                    <th className="px-5 py-3">Firefighter</th>
                    <th className="px-5 py-3">Shift</th>
                    <th className="px-5 py-3">From</th>
                    <th className="px-5 py-3">To</th>
                    <th className="px-5 py-3">Reason</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {leaveRowsInPeriod.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                        No leave applications match the current filters.
                      </td>
                    </tr>
                  )}
                  {leaveRowsInPeriod.map((r) => (
                    <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                      <td className="px-5 py-3 font-medium">{r.firefighterName}</td>
                      <td className="px-5 py-3">{shiftDisplayName(r.shiftId, roster)}</td>
                      <td className="px-5 py-3">{r.startDate}</td>
                      <td className="px-5 py-3">{r.endDate}</td>
                      <td className="px-5 py-3">{r.reason || '—'}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(r.status)}`}
                        >
                          {r.status}
                        </span>
                        {r.status === 'rejected' && (
                          <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                            Reason: {r.declineReason || '—'}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        {r.status === 'pending' ? (
                          <div className="flex min-w-[280px] flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleLeaveApproval(r.id, 'approved')}
                              className="rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                            >
                              Approve
                            </button>
                            <input
                              type="text"
                              value={leaveDeclineReasons[r.id] ?? ''}
                              onChange={(e) =>
                                setLeaveDeclineReasons((prev) => ({
                                  ...prev,
                                  [r.id]: e.target.value,
                                }))
                              }
                              placeholder="Decline reason"
                              className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleLeaveApproval(r.id, 'rejected')}
                              className="rounded bg-slate-200 px-2 py-1 text-xs font-medium text-slate-800 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}
