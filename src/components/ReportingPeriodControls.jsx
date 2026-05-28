/**
 * Shared Weekly / Monthly period UI (aligned with HR reporting rules).
 * Clock-out date is used when filtering records in parent components.
 */
export default function ReportingPeriodControls({
  idPrefix = 'rp',
  periodMode,
  onPeriodModeChange,
  weekFrom,
  weekTo,
  onWeekFromChange,
  onWeekToChange,
  monthStr,
  onMonthStrChange,
  onThisWeek,
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onPeriodModeChange('weekly')}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
            periodMode === 'weekly'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          Weekly
        </button>
        <button
          type="button"
          onClick={() => onPeriodModeChange('monthly')}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
            periodMode === 'monthly'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          Monthly
        </button>
      </div>

      {periodMode === 'weekly' && (
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label
              htmlFor={`${idPrefix}-week-from`}
              className="block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              From
            </label>
            <input
              id={`${idPrefix}-week-from`}
              type="date"
              value={weekFrom}
              onChange={(e) => onWeekFromChange(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-week-to`}
              className="block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              To
            </label>
            <input
              id={`${idPrefix}-week-to`}
              type="date"
              value={weekTo}
              onChange={(e) => onWeekToChange(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button
            type="button"
            onClick={onThisWeek}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            This week
          </button>
        </div>
      )}

      {periodMode === 'monthly' && (
        <div>
          <label
            htmlFor={`${idPrefix}-month`}
            className="block text-xs font-medium text-slate-500 dark:text-slate-400"
          >
            Month
          </label>
          <input
            id={`${idPrefix}-month`}
            type="month"
            value={monthStr}
            onChange={(e) => onMonthStrChange(e.target.value)}
            className="mt-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-white"
          />
        </div>
      )}
    </div>
  )
}
