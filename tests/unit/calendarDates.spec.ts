import { expect, test } from '@playwright/test'
import {
  addDays,
  addMonths,
  clampDay,
  isDayDisabled,
  localDay,
  monthWeeks,
  moveDay,
  withTimeOf,
} from '../../src/Inputs/Calendar/calendarDates'
import { formatDate, parseDate } from '../../src/Inputs/Calendar/dateFormat'
import {
  formatDay,
  fromDateString,
  parseTypedDate,
  toDateString,
} from '../../src/Inputs/DateRange/dates'

// Node takes a new TZ at once
const inZone = (zone: string) => {
  test.beforeEach(() => {
    process.env.TZ = zone
  })
}
const day = (value: string) => fromDateString(value)!

// the clocks change at midnight in São Paulo (until 2019), at 2:00 or 3:00 in the others
for (const zone of [
  'UTC',
  'America/New_York',
  'Europe/Prague',
  'Asia/Kolkata',
  'Pacific/Auckland',
  'America/Sao_Paulo',
]) {
  test.describe(zone, () => {
    inZone(zone)

    test('the zone is in use', () => {
      expect(Intl.DateTimeFormat().resolvedOptions().timeZone.replace('Calcutta', 'Kolkata')).toBe(
        zone,
      )
    })

    test('every day of the years with clock changes follows the one before', () => {
      for (const year of [2018, 2026, 2028]) {
        let date = localDay(year, 0, 1)
        const days = year === 2028 ? 366 : 365
        for (let count = 1; count <= days; count++) {
          const value = toDateString(date)
          expect(toDateString(day(value))).toBe(value)
          expect(toDateString(addDays(addDays(date, 1), -1))).toBe(value)
          expect(formatDate(parseDate(value, 'yyyy-MM-dd')!, 'yyyy-MM-dd')).toBe(value)
          date = addDays(date, 1)
        }
        expect(toDateString(date)).toBe(`${year + 1}-01-01`)
      }
    })

    test('months have each of their days once, in whole weeks', () => {
      for (const year of [2018, 2026]) {
        for (let month = 0; month < 12; month++) {
          for (const start of [0, 1, 6] as const) {
            const weeks = monthWeeks(localDay(year, month, 1), start)
            expect(weeks.every((week) => week.length === 7 && week[0].getDay() === start)).toBe(
              true,
            )
            const days = weeks.flat()
            const own = days.filter((date) => date.getMonth() === month)
            expect(own.map((date) => date.getDate())).toEqual(
              Array.from({ length: own.length }, (_, i) => i + 1),
            )
            expect(own.length).toBe(new Date(year, month + 1, 0).getDate())
            expect(new Set(days.map(toDateString)).size).toBe(days.length)
          }
        }
      }
    })
  })
}

test.describe('days', () => {
  inZone('Europe/Prague')

  test('a month further is the same day, or the last of a shorter month', () => {
    expect(toDateString(addMonths(day('2026-01-31'), 1))).toBe('2026-02-28')
    expect(toDateString(addMonths(day('2028-01-31'), 1))).toBe('2028-02-29')
    expect(toDateString(addMonths(day('2028-02-29'), 12))).toBe('2029-02-28')
    expect(toDateString(addMonths(day('2026-12-15'), 1))).toBe('2027-01-15')
    expect(toDateString(addMonths(day('2026-01-15'), -1))).toBe('2025-12-15')
  })

  test('years under 100 are not moved to the 1900s', () => {
    expect(localDay(26, 0, 1).getFullYear()).toBe(26)
    expect(addDays(localDay(26, 0, 1), 1).getFullYear()).toBe(26)
    expect(toDateString(day('0026-03-04'))).toBe('0026-03-04')
  })

  test('a day keeps the time of another date', () => {
    const date = withTimeOf(day('2026-03-29'), new Date(2026, 0, 1, 17, 45, 30, 123))
    expect(date.getMilliseconds()).toBe(123)
    expect(formatDate(date, 'yyyy-MM-dd HH:mm:ss')).toBe('2026-03-29 17:45:30')
  })

  test('limits count whole days, whatever their time', () => {
    const limits = {
      minDate: new Date(2026, 11, 5, 18),
      maxDate: new Date(2026, 11, 20, 3),
      excludeDates: [new Date(2026, 11, 10, 12)],
      filterDate: (date: Date) => date.getDay() !== 0,
    }
    const disabled = (value: string) => isDayDisabled(day(value), limits)
    expect(disabled('2026-12-04')).toBe(true)
    expect(disabled('2026-12-05')).toBe(false)
    expect(disabled('2026-12-06')).toBe(true) // Sunday
    expect(disabled('2026-12-10')).toBe(true)
    expect(disabled('2026-12-19')).toBe(false)
    expect(isDayDisabled(day('2026-12-20'), { maxDate: limits.maxDate })).toBe(false)
    expect(disabled('2026-12-21')).toBe(true)
    expect(toDateString(clampDay(day('2027-01-01'), limits))).toBe('2026-12-20')
  })
})

test.describe('keys', () => {
  inZone('America/Sao_Paulo')

  const move = (from: string, key: string, limits = {}, shiftKey = false, start: 0 | 1 = 1) => {
    const next = moveDay(day(from), { key, shiftKey }, start, limits)
    return next && toDateString(next)
  }

  test('move by day, week, month and year', () => {
    expect(move('2026-12-16', 'ArrowLeft')).toBe('2026-12-15')
    expect(move('2026-12-31', 'ArrowRight')).toBe('2027-01-01')
    expect(move('2026-12-02', 'ArrowUp')).toBe('2026-11-25')
    expect(move('2026-12-16', 'ArrowDown')).toBe('2026-12-23')
    expect(move('2026-12-16', 'Home')).toBe('2026-12-14')
    expect(move('2026-12-16', 'End')).toBe('2026-12-20')
    expect(move('2026-12-16', 'Home', {}, false, 0)).toBe('2026-12-13')
    expect(move('2026-12-16', 'End', {}, false, 0)).toBe('2026-12-19')
    expect(move('2026-03-31', 'PageUp')).toBe('2026-02-28')
    expect(move('2026-01-31', 'PageDown')).toBe('2026-02-28')
    expect(move('2028-02-29', 'PageDown', {}, true)).toBe('2029-02-28')
    expect(move('2026-12-16', 'PageUp', {}, true)).toBe('2025-12-16')
    // the clocks change at midnight between these two
    expect(move('2018-11-03', 'ArrowRight')).toBe('2018-11-04')
    expect(move('2018-11-05', 'ArrowLeft')).toBe('2018-11-04')
  })

  test('other keys do nothing', () => {
    for (const key of ['a', 'Tab', 'Escape', 'toString']) expect(move('2026-12-16', key)).toBeNull()
  })

  test('stay within the limits and pass over days that can not be picked', () => {
    const limits = { minDate: day('2026-12-03'), maxDate: day('2026-12-20') }
    expect(move('2026-12-05', 'ArrowUp', limits)).toBe('2026-12-03')
    expect(move('2026-12-03', 'ArrowLeft', limits)).toBe('2026-12-03')
    expect(move('2026-12-16', 'PageDown', limits)).toBe('2026-12-20')

    const weekdays = { filterDate: (date: Date) => date.getDay() % 6 !== 0 }
    expect(move('2026-12-18', 'ArrowRight', weekdays)).toBe('2026-12-21')
    expect(move('2026-12-21', 'ArrowLeft', weekdays)).toBe('2026-12-18')
    expect(move('2026-12-16', 'End', weekdays)).toBe('2026-12-18')
    // Sunday the 20th is the last day: back to the Friday before it
    expect(move('2026-12-17', 'PageDown', { ...limits, ...weekdays })).toBe('2026-12-18')
    // nothing else to go to
    expect(move('2026-12-16', 'ArrowRight', { filterDate: () => false })).toBe('2026-12-16')
  })
})

test.describe('text', () => {
  inZone('America/New_York')

  const parse = (text: string, format: string, isDone = false) => {
    const date = parseDate(text, format, { isDone, reference: new Date(2026, 4, 6) })
    return date && formatDate(date, 'yyyy-MM-dd HH:mm')
  }

  test('writes the tokens', () => {
    const date = new Date(2026, 11, 3, 0, 5, 9)
    expect(formatDate(date, 'dd/MM/yyyy')).toBe('03/12/2026')
    expect(formatDate(date, 'd MMM yy')).toBe('3 Dec 26')
    expect(formatDate(date, 'EEEE, MMMM do, yyyy')).toBe('Thursday, December 3rd, 2026')
    expect(formatDate(date, "M/d 'at' h:mm:ss aa")).toBe('12/3 at 12:05:09 AM')
    expect(formatDate(new Date(2026, 11, 3, 15, 0), 'HH:mm hh a')).toBe('15:00 03 PM')
    expect(
      [1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map((d) => formatDate(new Date(2026, 0, d), 'do')),
    ).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd'])
  })

  test('reads what it writes', () => {
    for (const format of ['dd/MM/yyyy', 'd MMM yyyy', 'MMMM do, yyyy', 'yyyy-MM-dd', 'dd.MM.yy']) {
      for (const value of ['2026-01-01', '2026-05-31', '2028-02-29', '2026-12-09']) {
        expect(parse(formatDate(day(value), format), format)).toBe(`${value} 00:00`)
      }
    }
    expect(parse('3/12/2026 9:05', 'dd/MM/yyyy HH:mm')).toBe('2026-12-03 09:05')
    expect(parse('12/3/2026 12:05 am', 'MM/dd/yyyy h:mm aa')).toBe('2026-12-03 00:05')
    expect(parse('12/3/2026 12:05 PM', 'MM/dd/yyyy h:mm aa')).toBe('2026-12-03 12:05')
    expect(parse('17 nov', 'd MMM')).toBe('2026-11-17 00:00')
    expect(parse('11/2027', 'MM/yyyy')).toBe('2027-11-01 00:00')
  })

  test('a year is not read before it is typed in full', () => {
    for (const text of ['1/2/2', '1/2/20', '1/2/202']) expect(parse(text, 'dd/MM/yyyy')).toBeNull()
    expect(parse('1/2/2027', 'dd/MM/yyyy')).toBe('2027-02-01 00:00')
    expect(parse('1/2/27', 'dd/MM/yyyy', true)).toBe('2027-02-01 00:00')
    expect(parse('1/2/202', 'dd/MM/yyyy', true)).toBeNull()
    const reference = new Date(1999, 0, 1)
    expect(parseDate('30/12/99', 'dd/MM/yy', { reference })?.getFullYear()).toBe(1999)
    expect(parseDate('30/12/01', 'dd/MM/yy', { reference })?.getFullYear()).toBe(2001)
  })

  test('refuses days and times that do not exist', () => {
    for (const text of ['31/04/2026', '29/02/2026', '00/01/2026', '01/13/2026', '1/1/2026x', 'no'])
      expect(parse(text, 'dd/MM/yyyy', true)).toBeNull()
    expect(parse('1/1/2026 24:00', 'dd/MM/yyyy HH:mm')).toBeNull()
    expect(parse('1/1/2026 13:00 pm', 'dd/MM/yyyy h:mm aa')).toBeNull()
    expect(parse('1 Foo 2026', 'd MMM yyyy')).toBeNull()
  })

  test('DateField still reads and writes its own', () => {
    expect(formatDay('2026-11-07')).toBe('7 Nov 2026')
    expect(formatDay('nope')).toBe('')
    const today = new Date(2026, 5, 1)
    for (const text of ['17 Nov 2026', '17 november 26', '17/11', '17.11.2026', '2026-11-17'])
      expect(parseTypedDate(text, today)).toBe('2026-11-17')
    expect(parseTypedDate('31/02/2026', today)).toBeNull()
  })
})
