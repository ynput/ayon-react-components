// Dates written and read with a pattern of Unicode tokens, such as `d MMM yyyy`, in English.
import { localDay } from './calendarDates'

const names = (options: Intl.DateTimeFormatOptions, count: number, day: (i: number) => Date) => {
  const { format } = new Intl.DateTimeFormat('en-US', options)
  return Array.from({ length: count }, (_, i) => format(day(i)))
}
export const MONTH_NAMES = names({ month: 'long' }, 12, (i) => new Date(2026, i, 1))
/** from Sunday, as `Date.getDay()` */
export const WEEKDAY_NAMES = names({ weekday: 'long' }, 7, (i) => new Date(2026, 1, 1 + i))

const pad = (value: number, length = 2) => String(value).padStart(length, '0')

const ordinal = (day: number) => {
  const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[day % 10]
  return `${day}${(day < 11 || day > 13) && suffix ? suffix : 'th'}`
}

type Field = 'year' | 'month' | 'day' | 'hour' | 'hour12' | 'minute' | 'second' | 'half'

interface Token {
  write: (date: Date) => string
  /** what is typed for it, with one group for the field's value */
  pattern: string
  field?: Field
}

const number = (
  field: Field,
  read: (date: Date) => number,
  length: number,
  digits = '1,2',
): Token => ({ field, pattern: `(\\d{${digits}})`, write: (date) => pad(read(date), length) })

const hour12 = (date: Date) => date.getHours() % 12 || 12
const month = (length?: number): Token => ({
  field: 'month',
  pattern: '([a-z]{3,})\\.?',
  write: (date) => MONTH_NAMES[date.getMonth()].slice(0, length),
})
const weekday = (length?: number): Token => ({
  pattern: '[a-z]+',
  write: (date) => WEEKDAY_NAMES[date.getDay()].slice(0, length),
})
const half: Token = {
  field: 'half',
  pattern: '([ap])\\.?m\\.?',
  write: (date) => (date.getHours() < 12 ? 'AM' : 'PM'),
}

const TOKENS: Record<string, Token> = {
  yyyy: number('year', (date) => date.getFullYear(), 4, '2,4'),
  yy: number('year', (date) => date.getFullYear() % 100, 2, '2'),
  M: number('month', (date) => date.getMonth() + 1, 1),
  MM: number('month', (date) => date.getMonth() + 1, 2),
  MMM: month(3),
  MMMM: month(),
  d: number('day', (date) => date.getDate(), 1),
  dd: number('day', (date) => date.getDate(), 2),
  do: {
    field: 'day',
    pattern: '(\\d{1,2})(?:st|nd|rd|th)?',
    write: (date) => ordinal(date.getDate()),
  },
  EEE: weekday(3),
  EEEE: weekday(),
  H: number('hour', (date) => date.getHours(), 1),
  HH: number('hour', (date) => date.getHours(), 2),
  h: number('hour12', hour12, 1),
  hh: number('hour12', hour12, 2),
  mm: number('minute', (date) => date.getMinutes(), 2),
  ss: number('second', (date) => date.getSeconds(), 2),
  a: half,
  aa: half,
}

/** a pattern's tokens and the text between them; text in single quotes is not read as tokens */
const parts = (format: string): (Token | string)[] =>
  (format.match(/'(?:[^']|'')*'|do|([A-Za-z])\1*|[^A-Za-z']+/g) ?? []).map((part) =>
    part === "''"
      ? "'"
      : part[0] === "'"
      ? part.slice(1, -1).replace(/''/g, "'")
      : TOKENS[part] ?? part,
  )

export const formatDate = (date: Date, format: string) =>
  parts(format)
    .map((part) => (typeof part === 'string' ? part : part.write(date)))
    .join('')

/** whether a pattern has a time in it */
export const hasTime = (format: string) =>
  parts(format).some((part) => typeof part !== 'string' && /hour|minute/.test(part.field ?? ''))

/**
 * A text written with a pattern as a local date; null when it is not one, or not a day that exists.
 * What the pattern leaves out comes from `reference`. While a year is being typed (`2`, `20`…) the
 * text is not a date yet; when `isDone`, two digits are the year nearest to `reference`.
 */
export const parseDate = (
  text: string,
  format: string,
  { reference = new Date(), isDone = false }: { reference?: Date; isDone?: boolean } = {},
): Date | null => {
  const tokens = parts(format)
  const pattern = tokens
    .map((part) =>
      typeof part === 'string'
        ? part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
        : part.pattern,
    )
    .join('')
  const match = text.trim().match(new RegExp(`^${pattern}$`, 'i'))
  if (!match) return null

  const typed: Partial<Record<Field, string>> = {}
  tokens
    .flatMap((part) => (typeof part === 'string' || !part.field ? [] : part.field))
    .forEach((field, index) => (typed[field] = match[index + 1].toLowerCase()))

  let year = typed.year ? Number(typed.year) : reference.getFullYear()
  if (typed.year && typed.year.length < 4) {
    // `yy` is always complete; three digits are never a year
    if (typed.year.length === 3 || (!isDone && format.includes('yyyy'))) return null
    year += 100 * Math.round((reference.getFullYear() - year) / 100)
  }
  const month = !typed.month
    ? typed.year
      ? 0
      : reference.getMonth()
    : /\d/.test(typed.month)
    ? Number(typed.month) - 1
    : MONTH_NAMES.findIndex((name) => name.toLowerCase().startsWith(typed.month!))
  const day = typed.day ? Number(typed.day) : typed.year || typed.month ? 1 : reference.getDate()

  const hour12 = Number(typed.hour12 ?? 0)
  const hour = typed.hour12
    ? (hour12 % 12) + (typed.half === 'p' ? 12 : 0)
    : Number(typed.hour ?? 0)
  const minute = Number(typed.minute ?? 0)
  const second = Number(typed.second ?? 0)
  if (hour12 > 12 || hour > 23 || minute > 59 || second > 59) return null

  const date = localDay(year, month, day)
  // 31 April, month 13
  if (month < 0 || date.getMonth() !== month || date.getDate() !== day) return null
  if (typed.hour ?? typed.hour12) date.setHours(hour, minute, second)
  return date
}
