import { useEffect, useMemo, useState } from 'react'
import Navbar from '../components/Navbar'
import ReportingPeriodControls from '../components/ReportingPeriodControls'
import Sidebar from '../components/Sidebar'
import { useAuth } from '../context/AuthContext'
import {
  endFirefighterShift,
  getAllFirefighterDutyHistoryForShift,
  getFirefightersByShift,
  getPersonnelDutySummaryForShift,
  startFirefighterShift,
} from '../services/firefighterService'
import {
  computePeriodRange,
  filterByClockOutInRange,
  formatDateInputValue,
  getLocalWeekRangeContaining,
} from '../services/hrReportingService'
import { sessionHours, toLocalDateString } from '../services/shiftOperationsService'
import { getShiftById, getShiftNotes, setShiftNotes } from '../services/shiftService'
import {
  createOvertimeRequest,
  getOvertimeRequests,
} from '../services/overtimeService'
import {
  createLeaveApplication,
  getLeaveApplications,
} from '../services/leaveService'

function formatHours(h) {
  if (h == null || Number.isNaN(h)) return '—'
  return `${h.toFixed(2)} h`
}

function formatLocalTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

function countLeaveDays(startDate, endDate) {
  if (!startDate || !endDate) return 0
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0
  if (end < start) return 0
  const dayMs = 24 * 60 * 60 * 1000
  return Math.floor((end.getTime() - start.getTime()) / dayMs) + 1
}

function statusBadgeClass(status) {
  if (status === 'approved') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
  if (status === 'pending') return 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
  if (status === 'rejected') return 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
  return 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
}

export default function ShiftDashboard() {
  const { user } = useAuth()
  const shiftId = user?.shift
  const shift = shiftId ? getShiftById(shiftId) : null
  const [tick, setTick] = useState(0)
  const [ffFlash, setFfFlash] = useState(null)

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

  const [notes, setNotes] = useState(() =>
    shiftId ? getShiftNotes(shiftId) : '',
  )
  const [overtime, setOvertime] = useState(() =>
    shiftId ? getOvertimeRequests({ shiftId }) : [],
  )
  const [otDate, setOtDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  )
  const [otHours, setOtHours] = useState('2')
  const [otReason, setOtReason] = useState('')
  const [leaveFirefighterId, setLeaveFirefighterId] = useState('')
  const [leaveStartDate, setLeaveStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  )
  const [leaveEndDate, setLeaveEndDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  )
  const [leaveReason, setLeaveReason] = useState('')
  const [leaveFlash, setLeaveFlash] = useState(null)

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000)
    return () => clearInterval(id)
  }, [])

  void tick
  const personnelSummary = shiftId
    ? getPersonnelDutySummaryForShift(shiftId)
    : null

  const allFfHistory = useMemo(() => {
    void tick
    return shiftId ? getAllFirefighterDutyHistoryForShift(shiftId) : []
  }, [shiftId, tick])

  const ffDutyHistory = useMemo(() => {
    const inPeriod = filterByClockOutInRange(
      allFfHistory,
      periodRange.start,
      periodRange.end,
    )
    return inPeriod.sort(
      (a, b) => new Date(b.clockOut) - new Date(a.clockOut),
    )
  }, [allFfHistory, periodRange])

  function applyThisWeek() {
    const { start, end } = getLocalWeekRangeContaining()
    setWeekFrom(formatDateInputValue(start))
    setWeekTo(formatDateInputValue(end))
  }

  const pendingCount = useMemo(
    () => overtime.filter((r) => r.status === 'pending').length,
    [overtime],
  )

  const firefighters = useMemo(
    () => {
      void tick
      return shiftId ? getFirefightersByShift(shiftId) : []
    },
    [shiftId, tick],
  )
  const leaveRows = useMemo(
    () => {
      void tick
      return shiftId ? getLeaveApplications({ shiftId }) : []
    },
    [shiftId, tick],
  )
  const selectedLeaveFirefighterId =
    leaveFirefighterId && firefighters.some((f) => f.id === leaveFirefighterId)
      ? leaveFirefighterId
      : (firefighters[0]?.id ?? '')
  const leaveDayCount = useMemo(
    () => countLeaveDays(leaveStartDate, leaveEndDate),
    [leaveStartDate, leaveEndDate],
  )

  function bumpDuty() {
    setTick((t) => t + 1)
  }

  function saveNotes() {
    if (!shiftId) return
    setShiftNotes(shiftId, notes)
  }

  function submitOvertime(e) {
    e.preventDefault()
    if (!shiftId) return
    createOvertimeRequest({
      shiftId,
      date: otDate,
      hours: otHours,
      reason: otReason,
    })
    setOvertime(getOvertimeRequests({ shiftId }))
    setOtReason('')
  }

  function submitLeaveApplication(e) {
    e.preventDefault()
    if (!shiftId) return
    const selected = firefighters.find((f) => f.id === selectedLeaveFirefighterId)
    if (!selected) {
      setLeaveFlash('Please select a firefighter.')
      return
    }
    const res = createLeaveApplication({
      shiftId,
      firefighterId: selected.id,
      firefighterName: selected.name,
      startDate: leaveStartDate,
      endDate: leaveEndDate,
      reason: leaveReason,
    })
    if (!res.ok) {
      setLeaveFlash(
        res.error === 'invalid_date_range'
          ? 'End date must be on or after start date.'
          : 'Could not submit leave request.',
      )
      return
    }
    setLeaveReason('')
    setLeaveFlash('Leave application submitted.')
    setTick((t) => t + 1)
  }

  function handleStartFirefighter(fid) {
    const res = startFirefighterShift(fid)
    if (!res.ok) {
      setFfFlash(
        res.error === 'already_on'
          ? 'Duty is already ON for this firefighter.'
          : 'Could not turn duty ON.',
      )
      return
    }
    setFfFlash(null)
    bumpDuty()
  }

  function handleEndFirefighter(fid) {
    const res = endFirefighterShift(fid)
    if (!res.ok) {
      setFfFlash(
        res.error === 'not_on'
          ? 'Duty is already OFF.'
          : 'Could not turn duty OFF.',
      )
      return
    }
    setFfFlash(null)
    bumpDuty()
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Navbar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 overflow-auto p-4 lg:p-8">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
            Shift dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            You are signed in as <strong>Shift {shiftId}</strong> (team view, not
            an individual user).
          </p>

          {shiftId && personnelSummary && (
            <section className="mt-6 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-6 shadow-sm dark:border-slate-700 dark:from-slate-900 dark:to-slate-950">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Shift operations
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Duty is tracked per firefighter (not per shift). Standard block =
                    12 h; combined stats use active sessions only.
                  </p>
                </div>
                <div
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${
                    personnelSummary.anyOnDuty
                      ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      personnelSummary.anyOnDuty
                        ? 'animate-pulse bg-emerald-500'
                        : 'bg-slate-400'
                    }`}
                    aria-hidden
                  />
                  {personnelSummary.onDutyCount} / {personnelSummary.rosterCount}{' '}
                  on duty
                </div>
              </div>

              {ffFlash && (
                <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-100">
                  {ffFlash}
                </p>
              )}

              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white/80 p-4 dark:border-slate-600 dark:bg-slate-800/80">
                  <p className="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
                    Today&apos;s hours (combined)
                  </p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatHours(personnelSummary.todayHours)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Sum of today&apos;s portion of each active session
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white/80 p-4 dark:border-slate-600 dark:bg-slate-800/80">
                  <p className="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
                    Projected OT (sessions)
                  </p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatHours(personnelSummary.projectedSessionOvertime)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Sum of max(0, hours − 12) per firefighter on duty
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white/80 p-4 dark:border-slate-600 dark:bg-slate-800/80">
                  <p className="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">
                    Roster
                  </p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                    {personnelSummary.onDutyCount} / {personnelSummary.rosterCount}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Firefighters currently on duty
                  </p>
                </div>
              </div>
            </section>
          )}

          {shiftId && (
            <section className="mt-6">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Firefighters
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Use Duty ON / Duty OFF for each person. Only one active session per
                firefighter.
              </p>
              {firefighters.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                  No firefighters listed for this shift.
                </p>
              ) : (
                <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {firefighters.map((f) => {
                    const elapsed =
                      f.dutyOn && f.dutyClockIn
                        ? sessionHours(f.dutyClockIn, new Date().toISOString())
                        : null
                    return (
                      <li
                        key={f.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"
                      >
                        <p className="font-medium text-slate-900 dark:text-white">
                          {f.name}
                        </p>
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                          Current status:{' '}
                          <span
                            className={`font-semibold ${
                              f.dutyOn
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {f.dutyOn ? 'ON' : 'OFF'}
                          </span>
                        </p>
                        {f.dutyOn && f.dutyClockIn && elapsed != null && (
                          <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                            Session hours:{' '}
                            <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                              {formatHours(elapsed)}
                            </span>
                          </p>
                        )}
                        {f.dutyOn && f.dutyClockIn && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Clocked in {formatLocalTime(f.dutyClockIn)}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={f.dutyOn}
                            onClick={() => handleStartFirefighter(f.id)}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Duty ON
                          </button>
                          <button
                            type="button"
                            disabled={!f.dutyOn}
                            onClick={() => handleEndFirefighter(f.id)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                          >
                            Duty OFF
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )}

          {shift && (
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                <p className="text-xs font-medium uppercase text-slate-500">
                  Shift lead (mock)
                </p>
                <p className="mt-1 font-medium text-slate-900 dark:text-white">
                  {shift.lead}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                <p className="text-xs font-medium uppercase text-slate-500">
                  Roster size (mock)
                </p>
                <p className="mt-1 font-medium text-slate-900 dark:text-white">
                  {shift.memberCount} people
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                <p className="text-xs font-medium uppercase text-slate-500">
                  Pending overtime
                </p>
                <p className="mt-1 font-medium text-slate-900 dark:text-white">
                  {pendingCount}
                </p>
              </div>
            </div>
          )}

          {shiftId && (
            <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-700">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Duty history
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Same rules as HR reporting: choose <strong>Weekly</strong> or{' '}
                  <strong>Monthly</strong>; rows appear when <strong>clock out</strong>{' '}
                  falls in the range (saved in this browser).
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Period: <strong>{periodRange.label}</strong>
                </p>
                <div className="mt-4">
                  <ReportingPeriodControls
                    idPrefix="shift"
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
              </div>
              {ffDutyHistory.length === 0 ? (
                <p className="px-5 py-6 text-sm text-slate-500">
                  No completed sessions in this period. Try another week/month, or use{' '}
                  <strong>Duty OFF</strong> on a firefighter card to record duty.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[880px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/80">
                      <tr>
                        <th className="px-5 py-3">Firefighter</th>
                        <th className="px-5 py-3">Date (start)</th>
                        <th className="px-5 py-3">Clock in</th>
                        <th className="px-5 py-3">Clock out</th>
                        <th className="px-5 py-3">Total</th>
                        <th className="px-5 py-3">OT</th>
                        <th className="px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {ffDutyHistory.map((r) => (
                        <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                          <td className="px-5 py-3 font-medium">
                            {r.firefighterName ?? r.firefighterId}
                          </td>
                          <td className="px-5 py-3">
                            {r.date ?? toLocalDateString(new Date(r.clockIn))}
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
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          <div className="mt-8 grid gap-8 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Shift notes (localStorage)
              </h2>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={4}
                className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                placeholder="Notes visible to this browser only…"
              />
              <button
                type="button"
                onClick={saveNotes}
                className="mt-2 rounded-lg bg-slate-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                Save notes
              </button>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Log overtime (mock)
              </h2>
              <form onSubmit={submitOvertime} className="mt-3 space-y-3">
                <input
                  type="date"
                  value={otDate}
                  onChange={(e) => setOtDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={otHours}
                  onChange={(e) => setOtHours(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                <input
                  type="text"
                  value={otReason}
                  onChange={(e) => setOtReason(e.target.value)}
                  placeholder="Reason"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
                >
                  Submit request
                </button>
              </form>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Apply for leave
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Submit leave for a firefighter in this shift. Chief will approve or
                decline.
              </p>
              <form onSubmit={submitLeaveApplication} className="mt-3 space-y-3">
                <select
                  value={selectedLeaveFirefighterId}
                  onChange={(e) => setLeaveFirefighterId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                >
                  {firefighters.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="date"
                    value={leaveStartDate}
                    onChange={(e) => setLeaveStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  />
                  <input
                    type="date"
                    value={leaveEndDate}
                    onChange={(e) => setLeaveEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <input
                  type="text"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  placeholder="Leave reason (optional)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                />
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Leave days requested:{' '}
                  <strong>{leaveDayCount > 0 ? leaveDayCount : 'Invalid range'}</strong>
                </p>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
                >
                  Submit leave request
                </button>
                {leaveFlash && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {leaveFlash}
                  </p>
                )}
              </form>
            </section>
          </div>

          <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-700">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Your shift overtime
              </h2>
            </div>
            <ul className="divide-y divide-slate-200 dark:divide-slate-700">
              {overtime.length === 0 && (
                <li className="px-5 py-4 text-sm text-slate-500">No rows yet.</li>
              )}
              {overtime.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                >
                  <span className="text-slate-900 dark:text-white">
                    {r.date} — {r.hours}h — {r.reason || '—'}
                  </span>
                  <span
                    className={
                      r.status === 'approved'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : r.status === 'pending'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-500'
                    }
                  >
                    {r.status}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-700">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Your shift leave applications
              </h2>
            </div>
            <ul className="divide-y divide-slate-200 dark:divide-slate-700">
              {leaveRows.length === 0 && (
                <li className="px-5 py-4 text-sm text-slate-500">No leave applications yet.</li>
              )}
              {leaveRows.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-col gap-2 px-5 py-3 text-sm text-slate-900 dark:text-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {r.firefighterName} - {r.startDate} to {r.endDate}
                    </span>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(r.status)}`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Reason: {r.reason || '—'}
                  </p>
                  {r.status === 'rejected' && (
                    <p className="text-xs text-rose-700 dark:text-rose-300">
                      Decline reason: {r.declineReason || '—'}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </main>
      </div>
    </div>
  )
}
