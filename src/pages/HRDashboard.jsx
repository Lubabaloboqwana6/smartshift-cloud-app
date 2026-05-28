import { useCallback, useEffect, useMemo, useState } from 'react'
import Navbar from '../components/Navbar'
import ReportingPeriodControls from '../components/ReportingPeriodControls'
import Sidebar from '../components/Sidebar'
import { getOvertimeRequests } from '../services/overtimeService'
import { getShifts } from '../services/shiftService'
import { getLeaveApplications } from '../services/leaveService'
import {
  aggregatePerFirefighter,
  aggregatePerShift,
  approvedFirefighterRecordsToCsv,
  approvedRecordsToCsv,
  computePeriodRange,
  downloadTextFile,
  filterByClockOutInRange,
  formatDateInputValue,
  getApprovedDutyRecords,
  getApprovedFirefighterDutyRecords,
  getLocalWeekRangeContaining,
  toLocalDateString,
  totalsFromRecords,
} from '../services/hrReportingService'

function shiftName(shiftId, roster) {
  return roster.find((s) => s.id === shiftId)?.name ?? `Shift ${shiftId}`
}

function formatHours(h) {
  if (h == null || Number.isNaN(h)) return '—'
  return `${Number(h).toFixed(2)} h`
}

function formatLocal(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

export default function HRDashboard() {
  const [tick, setTick] = useState(0)
  const [periodMode, setPeriodMode] = useState('weekly')
  /** 'all' | 'A' | 'B' | 'C' | 'D' — narrow reports to one shift */
  const [shiftScope, setShiftScope] = useState('all')
  /** Optional overlay for Shift overtime requests (separate from duty records). */
  const [includeOvertimeRequests, setIncludeOvertimeRequests] = useState(false)

  const defWeek = useMemo(() => getLocalWeekRangeContaining(), [])
  const [weekFrom, setWeekFrom] = useState(() => formatDateInputValue(defWeek.start))
  const [weekTo, setWeekTo] = useState(() => formatDateInputValue(defWeek.end))

  const [monthStr, setMonthStr] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })

  const roster = useMemo(() => getShifts(), [])
  const shiftIds = useMemo(() => roster.map((s) => s.id), [roster])

  useEffect(() => {
    function onStorage(e) {
      if (
        e.key === 'smartshifts_duty_records' ||
        e.key === 'smartshifts_firefighter_duty_history' ||
        e.key === 'smartshifts_overtime' ||
        e.key === 'smartshifts_leave_applications' ||
        e.key == null
      ) {
        setTick((t) => t + 1)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const refresh = useCallback(() => setTick((t) => t + 1), [])

  const approvedTeamAll = useMemo(() => {
    void tick
    return getApprovedDutyRecords()
  }, [tick])

  const approvedFfAll = useMemo(() => {
    void tick
    return getApprovedFirefighterDutyRecords()
  }, [tick])

  const periodRange = useMemo(
    () => computePeriodRange(periodMode, weekFrom, weekTo, monthStr),
    [periodMode, weekFrom, weekTo, monthStr],
  )

  /** Team-level rows in period, then optional shift scope. */
  const periodTeamRecords = useMemo(() => {
    const inPeriod = filterByClockOutInRange(
      approvedTeamAll,
      periodRange.start,
      periodRange.end,
    )
    if (shiftScope === 'all') return inPeriod
    return inPeriod.filter((r) => r.shift === shiftScope)
  }, [approvedTeamAll, periodRange, shiftScope])

  /** Approved firefighter sessions in period, then optional shift scope. */
  const periodFfRecords = useMemo(() => {
    const inPeriod = filterByClockOutInRange(
      approvedFfAll,
      periodRange.start,
      periodRange.end,
    )
    if (shiftScope === 'all') return inPeriod
    return inPeriod.filter((r) => r.shift === shiftScope)
  }, [approvedFfAll, periodRange, shiftScope])

  const ffTotals = useMemo(() => totalsFromRecords(periodFfRecords), [periodFfRecords])
  const perFirefighter = useMemo(
    () => aggregatePerFirefighter(periodFfRecords),
    [periodFfRecords],
  )

  const teamTotals = useMemo(() => totalsFromRecords(periodTeamRecords), [periodTeamRecords])
  const perShift = useMemo(
    () => aggregatePerShift(periodTeamRecords, shiftIds),
    [periodTeamRecords, shiftIds],
  )
  const approvedOvertimeRequests = useMemo(() => {
    void tick
    const rows = getOvertimeRequests({ status: 'approved' })
    const s = periodRange.start.getTime()
    const e = periodRange.end.getTime()
    return rows.filter((r) => {
      const t = new Date(`${r.date}T12:00:00`).getTime()
      if (Number.isNaN(t)) return false
      if (t < s || t > e) return false
      if (shiftScope !== 'all' && r.shiftId !== shiftScope) return false
      return true
    })
  }, [tick, periodRange, shiftScope])
  const overtimeRequestHours = useMemo(
    () =>
      Math.round(
        approvedOvertimeRequests.reduce(
          (sum, r) => sum + (Number(r.hours) || 0),
          0,
        ) * 1000,
      ) / 1000,
    [approvedOvertimeRequests],
  )
  const leaveApplicationsInPeriod = useMemo(() => {
    void tick
    const rows = getLeaveApplications()
    const s = periodRange.start.getTime()
    const e = periodRange.end.getTime()
    return rows.filter((r) => {
      const t = new Date(`${r.startDate}T12:00:00`).getTime()
      if (Number.isNaN(t)) return false
      if (t < s || t > e) return false
      if (shiftScope !== 'all' && r.shiftId !== shiftScope) return false
      return true
    })
  }, [tick, periodRange, shiftScope])

  function applyThisWeek() {
    const { start, end } = getLocalWeekRangeContaining()
    setWeekFrom(formatDateInputValue(start))
    setWeekTo(formatDateInputValue(end))
  }

  function handleExportCsv() {
    const csv = approvedFirefighterRecordsToCsv(periodFfRecords)
    const safe = periodMode === 'weekly' ? `week-${weekFrom}` : monthStr
    const scope = shiftScope === 'all' ? 'all-shifts' : `shift-${shiftScope}`
    downloadTextFile(
      csv,
      `smartshifts-hr-firefighters-approved-${scope}-${safe}.csv`,
    )
  }

  function handleExportTeamCsv() {
    const csv = approvedRecordsToCsv(periodTeamRecords)
    const safe = periodMode === 'weekly' ? `week-${weekFrom}` : monthStr
    const scope = shiftScope === 'all' ? 'all-shifts' : `shift-${shiftScope}`
    downloadTextFile(csv, `smartshifts-hr-team-approved-${scope}-${safe}.csv`)
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <Navbar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 overflow-auto p-4 lg:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-xl font-semibold text-slate-900 dark:text-white">
                HR reporting
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Read-only <strong>approved</strong> data. Choose <strong>Weekly</strong>{' '}
                or <strong>Monthly</strong>, then optionally a <strong>shift</strong> to
                see that team only. Period uses <strong>clock-out</strong> date (local),
                same as Shift/Chief reporting.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={refresh}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Refresh
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={periodFfRecords.length === 0}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white shadow hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Download CSV (firefighters)
              </button>
              <button
                type="button"
                onClick={handleExportTeamCsv}
                disabled={periodTeamRecords.length === 0}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Download CSV (team)
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Total shifts worked (firefighters)
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {ffTotals.totalShifts}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Approved sessions in period (grouped by person below)
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Total overtime hours (firefighters)
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {formatHours(ffTotals.totalOvertimeHours)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Sum of approved OT (FF)</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Period
              </p>
              <p className="mt-2 text-sm font-medium text-slate-900 dark:text-white">
                {periodRange.label}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {shiftScope === 'all'
                  ? 'All shifts · clock-out date (local)'
                  : `${shiftName(shiftScope, roster)} only`}
              </p>
            </div>
          </div>
          {includeOvertimeRequests && (
            <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-900 dark:bg-indigo-950/20">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                Optional overtime request overlay
              </p>
              <p className="mt-1 text-sm text-indigo-900 dark:text-indigo-100">
                Approved requests in period: <strong>{approvedOvertimeRequests.length}</strong>{' '}
                · Hours: <strong>{formatHours(overtimeRequestHours)}</strong>
              </p>
              <p className="mt-1 text-xs text-indigo-700/80 dark:text-indigo-300/80">
                This section is for Shift overtime requests only and does not alter
                duty-session totals above.
              </p>
            </div>
          )}

          <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Reporting period
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Same controls as Chief (review) and Shift (history filter): sessions count
              when <strong>clock out</strong> falls in the range.
            </p>
            <div className="mt-4">
              <ReportingPeriodControls
                idPrefix="hr"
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

            <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-700">
              <label
                htmlFor="hr-shift-scope"
                className="text-sm font-semibold text-slate-900 dark:text-white"
              >
                Shift scope
              </label>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                All shifts, or one team (A–D) for weekly / monthly breakdowns.
              </p>
              <select
                id="hr-shift-scope"
                value={shiftScope}
                onChange={(e) => setShiftScope(e.target.value)}
                className="mt-2 w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              >
                <option value="all">All shifts</option>
                <option value="A">Shift A</option>
                <option value="B">Shift B</option>
                <option value="C">Shift C</option>
                <option value="D">Shift D</option>
              </select>
              <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={includeOvertimeRequests}
                  onChange={(e) => setIncludeOvertimeRequests(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600"
                />
                Include approved Shift overtime requests in this report view (optional)
              </label>
            </div>
          </section>

          {includeOvertimeRequests && (
            <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-700">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Overtime requests detail (approved)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Optional dataset from Shift overtime logs; filtered by selected period and scope.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/80">
                    <tr>
                      <th className="px-5 py-3">Shift</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Hours</th>
                      <th className="px-5 py-3">Reason</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                    {approvedOvertimeRequests.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                          No approved overtime requests in this period.
                        </td>
                      </tr>
                    )}
                    {approvedOvertimeRequests.map((r) => (
                      <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                        <td className="px-5 py-3 font-medium">{shiftName(r.shiftId, roster)}</td>
                        <td className="px-5 py-3">{r.date}</td>
                        <td className="px-5 py-3 tabular-nums">{formatHours(r.hours)}</td>
                        <td className="px-5 py-3">{r.reason || '—'}</td>
                        <td className="px-5 py-3">approved</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-700">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Per firefighter (approved)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Grouped: each person&apos;s session count and OT sum in this period (
                {periodFfRecords.length} session{periodFfRecords.length === 1 ? '' : 's'})
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/80">
                  <tr>
                    <th className="px-5 py-3">Firefighter</th>
                    <th className="px-5 py-3">Total shifts worked</th>
                    <th className="px-5 py-3">Total overtime hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {perFirefighter.length === 0 && (
                    <tr>
                      <td
                        colSpan={3}
                        className="px-5 py-8 text-center text-slate-500"
                      >
                        No approved firefighter sessions in this period.
                      </td>
                    </tr>
                  )}
                  {perFirefighter.map((row) => (
                    <tr key={row.firefighterId} className="text-slate-800 dark:text-slate-200">
                      <td className="px-5 py-3 font-medium">{row.firefighterName}</td>
                      <td className="px-5 py-3 tabular-nums">{row.shiftsWorked}</td>
                      <td className="px-5 py-3 tabular-nums">
                        {formatHours(row.overtimeHours)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-700">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Leave applications
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Read-only leave applications with approval status and decline reason.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/80">
                  <tr>
                    <th className="px-5 py-3">Firefighter</th>
                    <th className="px-5 py-3">Shift</th>
                    <th className="px-5 py-3">From</th>
                    <th className="px-5 py-3">To</th>
                    <th className="px-5 py-3">Reason</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Decline reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {leaveApplicationsInPeriod.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                        No leave applications in this period.
                      </td>
                    </tr>
                  )}
                  {leaveApplicationsInPeriod.map((r) => (
                    <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                      <td className="px-5 py-3 font-medium">{r.firefighterName}</td>
                      <td className="px-5 py-3">{shiftName(r.shiftId, roster)}</td>
                      <td className="px-5 py-3">{r.startDate}</td>
                      <td className="px-5 py-3">{r.endDate}</td>
                      <td className="px-5 py-3">{r.reason || '—'}</td>
                      <td className="px-5 py-3">{r.status}</td>
                      <td className="px-5 py-3">{r.declineReason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-700">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Firefighter duty detail
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                One row per approved session · same period filter as above
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/80">
                  <tr>
                    <th className="px-5 py-3">Firefighter</th>
                    <th className="px-5 py-3">Shift</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Hours</th>
                    <th className="px-5 py-3">Overtime</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {periodFfRecords.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-8 text-center text-slate-500"
                      >
                        No approved firefighter duties in this period.
                      </td>
                    </tr>
                  )}
                  {periodFfRecords.map((r) => (
                    <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                      <td className="px-5 py-3 font-medium">
                        {r.firefighterName ?? r.firefighterId}
                      </td>
                      <td className="px-5 py-3">{shiftName(r.shift, roster)}</td>
                      <td className="px-5 py-3">
                        {r.date ?? toLocalDateString(new Date(r.clockIn))}
                      </td>
                      <td className="px-5 py-3 tabular-nums">{formatHours(r.totalHours)}</td>
                      <td className="px-5 py-3 tabular-nums">{formatHours(r.overtimeHours)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-700">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Per shift breakdown (team-level)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Approved team sessions · {teamTotals.totalShifts} session
                {teamTotals.totalShifts === 1 ? '' : 's'} ·{' '}
                {formatHours(teamTotals.totalOvertimeHours)} OT total
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/80">
                  <tr>
                    <th className="px-5 py-3">Shift</th>
                    <th className="px-5 py-3">Shifts worked</th>
                    <th className="px-5 py-3">Overtime hours</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {perShift.map((row) => (
                    <tr key={row.shiftId} className="text-slate-800 dark:text-slate-200">
                      <td className="px-5 py-3 font-medium">
                        {shiftName(row.shiftId, roster)}
                      </td>
                      <td className="px-5 py-3 tabular-nums">{row.shiftsWorked}</td>
                      <td className="px-5 py-3 tabular-nums">
                        {formatHours(row.overtimeHours)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-8 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-700">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Team-level duty detail
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {periodTeamRecords.length} record
                {periodTeamRecords.length === 1 ? '' : 's'} · shift-wide sessions · status
                = approved
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-800/80">
                  <tr>
                    <th className="px-5 py-3">Shift</th>
                    <th className="px-5 py-3">Start date</th>
                    <th className="px-5 py-3">Clock in</th>
                    <th className="px-5 py-3">Clock out</th>
                    <th className="px-5 py-3">Hours</th>
                    <th className="px-5 py-3">Overtime</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {periodTeamRecords.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-8 text-center text-slate-500"
                      >
                        No approved team duties in this period.
                      </td>
                    </tr>
                  )}
                  {periodTeamRecords.map((r) => (
                    <tr key={r.id} className="text-slate-800 dark:text-slate-200">
                      <td className="px-5 py-3 font-medium">
                        {shiftName(r.shift, roster)}
                      </td>
                      <td className="px-5 py-3">{r.date}</td>
                      <td className="px-5 py-3">{formatLocal(r.clockIn)}</td>
                      <td className="px-5 py-3">{formatLocal(r.clockOut)}</td>
                      <td className="px-5 py-3 tabular-nums">{formatHours(r.totalHours)}</td>
                      <td className="px-5 py-3 tabular-nums">{formatHours(r.overtimeHours)}</td>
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
