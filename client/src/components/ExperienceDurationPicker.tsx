import { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronDown, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/cn';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTH_LOOKUP: Readonly<Record<string, number>> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export type DurationState =
  | {
      mode: 'structured';
      startMonth: number | null;
      startYear: number | null;
      endMonth: number | null;
      endYear: number | null;
      isCurrent: boolean;
    }
  | {
      mode: 'legacy';
      legacyText: string;
      isCurrent: boolean;
    };

function parseMonthYearToken(
  token: string,
): { month: number | null; year: number } | null {
  const cleaned = token.trim().replace(/,/g, '');
  if (!cleaned) return null;

  const yearOnly = /^(\d{4})$/.exec(cleaned);
  if (yearOnly) {
    const year = Number(yearOnly[1]);
    if (year >= 1990 && year <= 2100) {
      return { month: null, year };
    }
  }

  const monthYear = /^([a-zA-Z]+)\.?\s+(\d{4})$/.exec(cleaned);
  if (monthYear) {
    const month = MONTH_LOOKUP[monthYear[1]!.toLowerCase()];
    const year = Number(monthYear[2]);
    if (month && year >= 1990 && year <= 2100) {
      return { month, year };
    }
  }

  return null;
}

const PRESENT_TOKENS = new Set(['present', 'current', 'ongoing', 'now']);

export function parseDuration(raw: string, isCurrent = false): DurationState {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      mode: 'structured',
      startMonth: null,
      startYear: null,
      endMonth: null,
      endYear: null,
      isCurrent: Boolean(isCurrent),
    };
  }

  // Split on en-dash, em-dash, hyphen with/without spaces, or " to "
  const rangeMatch = /^(.+?)\s*(?:[–—-]|\bto\b)\s*(.+)$/i.exec(trimmed);
  if (rangeMatch) {
    const startToken = rangeMatch[1]!.trim();
    const endToken = rangeMatch[2]!.trim();
    const startParsed = parseMonthYearToken(startToken);
    if (startParsed) {
      const startMonth = startParsed.month ?? 1;
      if (PRESENT_TOKENS.has(endToken.toLowerCase())) {
        return {
          mode: 'structured',
          startMonth,
          startYear: startParsed.year,
          endMonth: null,
          endYear: null,
          isCurrent: true,
        };
      }
      const endParsed = parseMonthYearToken(endToken);
      if (endParsed) {
        return {
          mode: 'structured',
          startMonth,
          startYear: startParsed.year,
          endMonth: endParsed.month ?? 12,
          endYear: endParsed.year,
          isCurrent: false,
        };
      }
    }
  }

  // Single token like "May 2026"
  const single = parseMonthYearToken(trimmed);
  if (single && single.month) {
    return {
      mode: 'structured',
      startMonth: single.month,
      startYear: single.year,
      endMonth: isCurrent ? null : single.month,
      endYear: isCurrent ? null : single.year,
      isCurrent: Boolean(isCurrent),
    };
  }

  // Lossless legacy fallback (e.g., "Past", "Summer 2025")
  return {
    mode: 'legacy',
    legacyText: trimmed,
    isCurrent: Boolean(isCurrent),
  };
}

export function formatDuration(state: DurationState): string {
  if (state.mode === 'legacy') {
    return state.legacyText.trim();
  }

  if (!state.startMonth || !state.startYear) {
    return '';
  }

  const startStr = `${MONTHS[state.startMonth - 1]} ${state.startYear}`;
  if (state.isCurrent) {
    return `${startStr} – Present`;
  }

  if (state.endMonth && state.endYear) {
    if (
      state.endMonth === state.startMonth &&
      state.endYear === state.startYear
    ) {
      return startStr;
    }
    return `${startStr} – ${MONTHS[state.endMonth - 1]} ${state.endYear}`;
  }

  return startStr;
}

export function computeHumanSpan(state: DurationState): string | null {
  if (state.mode === 'legacy') return null;
  if (!state.startMonth || !state.startYear) return null;

  const now = new Date();
  const targetYear = state.isCurrent ? now.getFullYear() : state.endYear;
  const targetMonth = state.isCurrent ? now.getMonth() + 1 : state.endMonth;

  if (!targetYear || !targetMonth) return null;

  const totalMonths =
    (targetYear - state.startYear) * 12 + (targetMonth - state.startMonth) + 1;

  if (totalMonths <= 0) {
    return state.isCurrent ? 'Upcoming' : null;
  }

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  if (years === 0) {
    return `${months} ${months === 1 ? 'mo' : 'mos'}`;
  }
  if (months === 0) {
    return `${years} ${years === 1 ? 'yr' : 'yrs'}`;
  }
  return `${years} ${years === 1 ? 'yr' : 'yrs'} ${months} ${months === 1 ? 'mo' : 'mos'}`;
}

function shiftMonthYear(
  year: number,
  month: number,
  deltaMonths: number,
): { year: number; month: number } {
  const zeroBased = year * 12 + (month - 1) + deltaMonths;
  return {
    year: Math.floor(zeroBased / 12),
    month: (zeroBased % 12) + 1,
  };
}

export interface ExperienceDurationPickerProps {
  idPrefix: string;
  duration: string;
  isCurrent: boolean;
  onChange: (duration: string, isCurrent: boolean) => void;
  onBlur?: () => void;
  error?: string;
}

export function ExperienceDurationPicker({
  idPrefix,
  duration,
  isCurrent,
  onChange,
  onBlur,
  error,
}: ExperienceDurationPickerProps) {
  const [state, setState] = useState<DurationState>(() =>
    parseDuration(duration, isCurrent),
  );

  // Sync if parent replaces entry cleanly (e.g., list reorder/delete)
  useEffect(() => {
    const currentFormatted = formatDuration(state);
    if (
      currentFormatted !== duration.trim() ||
      state.isCurrent !== isCurrent
    ) {
      setState(parseDuration(duration, isCurrent));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duration, isCurrent]);

  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const yearOptions = useMemo(() => {
    const years = new Set<number>();
    for (let y = currentYear + 1; y >= currentYear - 10; y--) {
      years.add(y);
    }
    if (state.mode === 'structured') {
      if (state.startYear) years.add(state.startYear);
      if (state.endYear) years.add(state.endYear);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [currentYear, state]);

  const commitState = (next: DurationState) => {
    setState(next);
    onChange(formatDuration(next), next.isCurrent);
  };

  const applyStartChange = (
    nextStartMonth: number | null,
    nextStartYear: number | null,
  ) => {
    if (state.mode !== 'structured') return;
    let nextEndMonth = state.endMonth;
    let nextEndYear = state.endYear;

    if (
      !state.isCurrent &&
      nextStartMonth &&
      nextStartYear &&
      nextEndMonth &&
      nextEndYear
    ) {
      const startVal = nextStartYear * 12 + nextStartMonth;
      const endVal = nextEndYear * 12 + nextEndMonth;
      if (endVal < startVal) {
        nextEndMonth = nextStartMonth;
        nextEndYear = nextStartYear;
      }
    }

    commitState({
      mode: 'structured',
      startMonth: nextStartMonth,
      startYear: nextStartYear,
      endMonth: nextEndMonth,
      endYear: nextEndYear,
      isCurrent: state.isCurrent,
    });
  };

  const applyEndChange = (
    nextEndMonth: number | null,
    nextEndYear: number | null,
  ) => {
    if (state.mode !== 'structured') return;
    let clampedMonth = nextEndMonth;
    if (
      state.startMonth &&
      state.startYear &&
      nextEndYear === state.startYear &&
      clampedMonth &&
      clampedMonth < state.startMonth
    ) {
      clampedMonth = state.startMonth;
    }

    commitState({
      mode: 'structured',
      startMonth: state.startMonth,
      startYear: state.startYear,
      endMonth: clampedMonth,
      endYear: nextEndYear,
      isCurrent: false,
    });
  };

  const handleToggleCurrent = (checked: boolean) => {
    if (state.mode !== 'structured') {
      commitState({ ...state, isCurrent: checked });
      return;
    }

    if (checked) {
      const startMonth = state.startMonth ?? currentMonth;
      const startYear = state.startYear ?? currentYear;
      commitState({
        mode: 'structured',
        startMonth,
        startYear,
        endMonth: null,
        endYear: null,
        isCurrent: true,
      });
    } else {
      let defaultEndMonth = currentMonth;
      let defaultEndYear = currentYear;
      if (state.startMonth && state.startYear) {
        const startVal = state.startYear * 12 + state.startMonth;
        const todayVal = currentYear * 12 + currentMonth;
        if (todayVal < startVal) {
          defaultEndMonth = state.startMonth;
          defaultEndYear = state.startYear;
        }
      }
      commitState({
        mode: 'structured',
        startMonth: state.startMonth,
        startYear: state.startYear,
        endMonth: state.endMonth ?? defaultEndMonth,
        endYear: state.endYear ?? defaultEndYear,
        isCurrent: false,
      });
    }
  };

  const applyPreset = (preset: 'term' | '3m' | '6m' | '1y') => {
    if (preset === 'term') {
      // Odd Sem: Jul–Nov, Even Sem: Jan–May
      const startMonth = currentMonth >= 7 ? 7 : 1;
      commitState({
        mode: 'structured',
        startMonth,
        startYear: currentYear,
        endMonth: null,
        endYear: null,
        isCurrent: true,
      });
      return;
    }

    const spanMonths = preset === '3m' ? 3 : preset === '6m' ? 6 : 12;
    const start = shiftMonthYear(currentYear, currentMonth, -(spanMonths - 1));
    commitState({
      mode: 'structured',
      startMonth: start.month,
      startYear: start.year,
      endMonth: currentMonth,
      endYear: currentYear,
      isCurrent: false,
    });
  };

  const formattedPreview = formatDuration(state);
  const humanSpan = computeHumanSpan(state);

  const selectClass = cn(
    'w-full appearance-none rounded-xl border bg-background pl-3 pr-8 py-2 text-xs font-medium text-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20 disabled:cursor-not-allowed disabled:bg-secondary/50 disabled:text-muted-foreground disabled:opacity-60',
    error ? 'border-house-red' : 'border-border',
  );

  if (state.mode === 'legacy') {
    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor={`${idPrefix}-legacy-duration`}
            className="block text-[11px] font-medium text-muted-foreground"
          >
            Time period *
          </label>
          <button
            type="button"
            onClick={() =>
              commitState({
                mode: 'structured',
                startMonth: currentMonth,
                startYear: currentYear,
                endMonth: null,
                endYear: null,
                isCurrent: state.isCurrent,
              })
            }
            className="inline-flex min-h-[28px] items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-[11px] font-semibold text-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-[#FF5400] cursor-pointer"
          >
            <RotateCcw size={11} aria-hidden="true" />
            <span>Switch to month/year picker</span>
          </button>
        </div>

        <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-3 py-2 text-[11px] text-foreground">
          Saved as <strong className="font-mono">&ldquo;{state.legacyText}&rdquo;</strong>. Keep editing below or switch to the month/year picker.
        </div>

        <input
          id={`${idPrefix}-legacy-duration`}
          type="text"
          value={state.legacyText}
          onChange={(e) =>
            commitState({
              mode: 'legacy',
              legacyText: e.target.value,
              isCurrent: state.isCurrent,
            })
          }
          onBlur={onBlur}
          maxLength={100}
          aria-invalid={Boolean(error) || undefined}
          placeholder="e.g. May 2026 – Present"
          className={cn(
            'w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus:border-[#FF5400] focus:ring-2 focus:ring-[#FF5400]/20',
            error ? 'border-house-red' : 'border-border',
          )}
        />

        {error ? (
          <p className="text-xs font-medium text-house-red">{error}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="block text-[11px] font-medium text-muted-foreground">
          Time period *
        </span>
        <label
          htmlFor={`${idPrefix}-current`}
          className="inline-flex min-h-[32px] cursor-pointer select-none items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground transition-colors duration-150 hover-fine:hover:border-foreground/30"
        >
          <input
            id={`${idPrefix}-current`}
            type="checkbox"
            checked={state.isCurrent}
            onChange={(e) => handleToggleCurrent(e.target.checked)}
            className="size-4 rounded border-border accent-[#FF5400] cursor-pointer"
          />
          <span>Currently active / Present</span>
        </label>
      </div>

      {/* 1-Click Quick Presets */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-muted-foreground mr-0.5">Presets:</span>
        {(
          [
            { id: 'term', label: 'Current Term' },
            { id: '3m', label: '3 Months' },
            { id: '6m', label: '6 Months' },
            { id: '1y', label: '1 Year' },
          ] as const
        ).map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => applyPreset(preset.id)}
            className="inline-flex min-h-[30px] items-center rounded-full border border-border bg-card px-2.5 text-[11px] font-semibold text-muted-foreground transition-colors duration-150 hover-fine:hover:border-[#FF5400]/50 hover-fine:hover:text-foreground cursor-pointer"
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Start & End Month/Year Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <fieldset className="space-y-1">
          <legend className="text-[11px] font-medium text-muted-foreground">
            Start date
          </legend>
          <div className="grid grid-cols-2 gap-2">
            <div className="relative">
              <label htmlFor={`${idPrefix}-start-month`} className="sr-only">
                Start month
              </label>
              <select
                id={`${idPrefix}-start-month`}
                value={state.startMonth ?? ''}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  applyStartChange(val, state.startYear ?? (val ? currentYear : null));
                }}
                onBlur={onBlur}
                aria-invalid={Boolean(error) || undefined}
                className={selectClass}
              >
                <option value="">Month</option>
                {MONTHS.map((label, idx) => (
                  <option key={label} value={idx + 1}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
            </div>

            <div className="relative">
              <label htmlFor={`${idPrefix}-start-year`} className="sr-only">
                Start year
              </label>
              <select
                id={`${idPrefix}-start-year`}
                value={state.startYear ?? ''}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  applyStartChange(state.startMonth ?? (val ? 1 : null), val);
                }}
                onBlur={onBlur}
                aria-invalid={Boolean(error) || undefined}
                className={selectClass}
              >
                <option value="">Year</option>
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="space-y-1" disabled={state.isCurrent}>
          <legend className="text-[11px] font-medium text-muted-foreground">
            {state.isCurrent ? 'End date (Present)' : 'End date'}
          </legend>
          <div className="grid grid-cols-2 gap-2">
            <div className="relative">
              <label htmlFor={`${idPrefix}-end-month`} className="sr-only">
                End month
              </label>
              <select
                id={`${idPrefix}-end-month`}
                value={state.isCurrent ? '' : (state.endMonth ?? '')}
                disabled={state.isCurrent}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  const fallbackYear = state.endYear ?? state.startYear ?? currentYear;
                  applyEndChange(val, val ? fallbackYear : null);
                }}
                onBlur={onBlur}
                className={selectClass}
              >
                <option value="">{state.isCurrent ? 'Present' : 'Month'}</option>
                {MONTHS.map((label, idx) => {
                  const monthNum = idx + 1;
                  const isBeforeStart =
                    Boolean(state.startYear) &&
                    Boolean(state.startMonth) &&
                    state.endYear === state.startYear &&
                    monthNum < state.startMonth!;
                  return (
                    <option
                      key={label}
                      value={monthNum}
                      disabled={isBeforeStart}
                    >
                      {label}
                    </option>
                  );
                })}
              </select>
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
            </div>

            <div className="relative">
              <label htmlFor={`${idPrefix}-end-year`} className="sr-only">
                End year
              </label>
              <select
                id={`${idPrefix}-end-year`}
                value={state.isCurrent ? '' : (state.endYear ?? '')}
                disabled={state.isCurrent}
                onChange={(e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  const fallbackMonth =
                    state.endMonth ??
                    (val && state.startYear === val
                      ? state.startMonth ?? 1
                      : currentMonth);
                  applyEndChange(val ? fallbackMonth : null, val);
                }}
                onBlur={onBlur}
                className={selectClass}
              >
                <option value="">{state.isCurrent ? 'Present' : 'Year'}</option>
                {yearOptions.map((y) => {
                  const isBeforeStart =
                    Boolean(state.startYear) && y < state.startYear!;
                  return (
                    <option key={y} value={y} disabled={isBeforeStart}>
                      {y}
                    </option>
                  );
                })}
              </select>
              <ChevronDown
                size={13}
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
            </div>
          </div>
        </fieldset>
      </div>

      {/* Live Preview Pill */}
      {formattedPreview ? (
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 font-mono text-[11px] text-muted-foreground tabular-nums">
          <Calendar size={12} className="text-[#FF5400] shrink-0" aria-hidden="true" />
          <span>
            Will display as:{' '}
            <strong className="font-semibold text-foreground">
              {formattedPreview}
            </strong>
            {humanSpan ? ` · ${humanSpan}` : ''}
          </span>
        </div>
      ) : null}

      {error ? (
        <p className="text-xs font-medium text-house-red">{error}</p>
      ) : null}
    </div>
  );
}
