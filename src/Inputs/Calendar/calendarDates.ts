// Local calendar days as Dates, without a date library. Days are always built from a year, month and
// day, never by adding milliseconds: a day is 23 or 25 hours long when the clocks change.

export type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** the days that can be picked */
export interface DayLimits {
  /** the first and last days that can be picked */
  minDate?: Date | null
  maxDate?: Date | null
  /** days that can't be picked */
  excludeDates?: Date[]
  /** false for a day that can't be picked */
  filterDate?: (date: Date) => boolean
}

/**
 * The start of a local day. `month` is 0–11; a month or day outside its range runs on into the next
 * or previous one. `new Date(26, 0, 1)` would be 1926: here the year 26 stays 26.
 */
export const localDay = (year: number, month: number, day: number) => {
  const date = new Date(0)
  date.setFullYear(year, month, day)
  date.setHours(0, 0, 0, 0)
  return date
}

export const startOfDay = (date: Date) =>
  localDay(date.getFullYear(), date.getMonth(), date.getDate())

/** the date when it is a real one: null for null, undefined, false and an Invalid Date */
export const validDate = (date: unknown) =>
  date instanceof Date && !isNaN(date.getTime()) ? date : null

/** a number per local day, in order: to compare days whatever their time */
export const dayNumber = (date: Date) =>
  date.getFullYear() * 10000 + date.getMonth() * 100 + date.getDate()

export const isSameDay = (a?: Date | null, b?: Date | null) =>
  !!a && !!b && dayNumber(a) === dayNumber(b)

export const addDays = (date: Date, days: number) =>
  localDay(date.getFullYear(), date.getMonth(), date.getDate() + days)

/** the same day of another month, or that month's last day when it is shorter */
export const addMonths = (date: Date, months: number) => {
  const month = date.getMonth() + months
  const lastDay = localDay(date.getFullYear(), month + 1, 0).getDate()
  return localDay(date.getFullYear(), month, Math.min(date.getDate(), lastDay))
}

/** the first day of a date's month */
export const startOfMonth = (date: Date) => localDay(date.getFullYear(), date.getMonth(), 1)

/** the months from one date to another, ignoring their days */
export const monthsBetween = (from: Date, to: Date) =>
  (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth()

/** a day at the time of another date */
export const withTimeOf = (day: Date, time?: Date | null) => {
  const date = startOfDay(day)
  if (time)
    date.setHours(time.getHours(), time.getMinutes(), time.getSeconds(), time.getMilliseconds())
  return date
}

/** a month's weeks, with the days of the months around it that complete the first and last week */
export const monthWeeks = (month: Date, weekStartsOn: WeekDay) => {
  const first = startOfMonth(month)
  const before = (first.getDay() - weekStartsOn + 7) % 7
  const days = localDay(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return Array.from({ length: Math.ceil((before + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(first, week * 7 + day - before)),
  )
}

/** the nearest day within the first and last that can be picked */
export const clampDay = (day: Date, { minDate, maxDate }: DayLimits) => {
  if (minDate && dayNumber(day) < dayNumber(minDate)) return startOfDay(minDate)
  if (maxDate && dayNumber(day) > dayNumber(maxDate)) return startOfDay(maxDate)
  return day
}

export const isDayDisabled = (day: Date, limits: DayLimits) =>
  !isSameDay(clampDay(day, limits), day) ||
  !!limits.excludeDates?.some((excluded) => isSameDay(excluded, day)) ||
  limits.filterDate?.(day) === false

/** how far to look for a day that can be picked */
const MAX_SKIPPED = 60

/**
 * The day a key moves to, null for other keys: arrows by a day or a week, Home and End to the ends
 * of the week, Page Up and Down by a month, with Shift by a year. Days that can't be picked are
 * passed over; when there is no other the day stays.
 */
export const moveDay = (
  day: Date,
  { key, shiftKey = false }: { key: string; shiftKey?: boolean },
  weekStartsOn: WeekDay,
  limits: DayLimits,
): Date | null => {
  const weekDay = (day.getDay() - weekStartsOn + 7) % 7
  const months = shiftKey ? 12 : 1
  // where the key goes, and the days to step from there while they can't be picked
  const moves: Record<string, () => [Date, number]> = {
    ArrowLeft: () => [addDays(day, -1), -1],
    ArrowRight: () => [addDays(day, 1), 1],
    ArrowUp: () => [addDays(day, -7), -7],
    ArrowDown: () => [addDays(day, 7), 7],
    Home: () => [addDays(day, -weekDay), 1],
    End: () => [addDays(day, 6 - weekDay), -1],
    PageUp: () => [addMonths(day, -months), 1],
    PageDown: () => [addMonths(day, months), -1],
  }
  if (!Object.hasOwn(moves, key)) return null

  const [goal, step] = moves[key]()
  let next = clampDay(goal, limits)
  // past the first or last day: back from there day by day
  const skip = isSameDay(next, goal) ? step : dayNumber(goal) < dayNumber(next) ? 1 : -1
  for (let skipped = 0; isDayDisabled(next, limits); skipped++) {
    next = addDays(next, skip)
    if (skipped === MAX_SKIPPED || !isSameDay(clampDay(next, limits), next)) return day
  }
  return next
}
