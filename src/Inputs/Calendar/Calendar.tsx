import {
  KeyboardEvent,
  MouseEvent,
  ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import clsx from 'clsx'
import { Icon } from '../../Icon'
import {
  DayLimits,
  WeekDay,
  addMonths,
  clampDay,
  dayNumber,
  isDayDisabled,
  isSameDay,
  monthWeeks,
  monthsBetween,
  moveDay,
  startOfDay,
  startOfMonth,
} from './calendarDates'
import { WEEKDAY_NAMES, formatDate } from './dateFormat'
import * as Styled from './Calendar.styled'

export interface CalendarProps extends DayLimits {
  selected?: Date | null
  /** the range shown: with `selectsRange` and no end, it runs to the day pointed at */
  startDate?: Date | null
  endDate?: Date | null
  selectsRange?: boolean
  /** the month shown without a date */
  openToDate?: Date | null
  monthsShown?: number
  weekStartsOn?: WeekDay
  disabled?: boolean
  /** a day that can be picked was clicked, or chosen with Enter or Space */
  onPick: (day: Date, event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => void
  /** keys pressed on a day, before the calendar uses them */
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void
  className?: string
  /** beside the months, such as a list of times */
  children?: ReactNode
}

/**
 * Months of days to pick from, for InputDate and DateRangeCalendar. One day takes the Tab key; from
 * there arrows, Home, End, Page Up and Page Down (with Shift: a year) move, and Enter or Space picks.
 */
export const Calendar = ({
  selected,
  startDate,
  endDate,
  selectsRange,
  openToDate,
  monthsShown = 1,
  weekStartsOn = 0,
  disabled,
  minDate,
  maxDate,
  excludeDates,
  filterDate,
  onPick,
  onKeyDown,
  className,
  children,
}: CalendarProps) => {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const limits = { minDate, maxDate, excludeDates, filterDate }
  const today = startOfDay(new Date())
  const isDisabled = (day: Date) => !!disabled || isDayDisabled(day, limits)

  // the day to show: the calendar goes to its month when it changes
  const shown = startOfDay(selected ?? startDate ?? clampDay(openToDate ?? today, limits))
  const [lastShown, setLastShown] = useState(shown)
  /** the first month in view */
  const [view, setView] = useState(() => startOfMonth(shown))
  /** the day the keyboard is on */
  const [active, setActive] = useState(shown)
  /** the day pointed at, or moved to with the keyboard: a range half picked runs to it */
  const [preview, setPreview] = useState<Date | null>(null)

  const isInView = (day: Date) => {
    const months = monthsBetween(view, day)
    return months >= 0 && months < monthsShown
  }
  if (!isSameDay(lastShown, shown)) {
    setLastShown(shown)
    setActive(shown)
    if (!isInView(shown)) setView(startOfMonth(shown))
  }

  // once rendered the focus goes to the day moved to; after an arrow was used, only when the arrow
  // is gone (no more months that way) and the focus with it
  const focusDay = useRef<'moved' | 'ifLost' | null>(null)
  useLayoutEffect(() => {
    const isLost = document.activeElement === document.body
    if (
      isLost
        ? focusDay.current
        : focusDay.current === 'moved' && root.current?.contains(document.activeElement)
    )
      root.current
        ?.querySelector<HTMLElement>('.date-calendar__day[tabindex="0"]')
        ?.focus({ preventScroll: true })
    focusDay.current = null
  })

  const showMonths = (step: -1 | 1) => {
    setView(addMonths(view, step))
    setActive(clampDay(addMonths(active, step), limits))
    setPreview(null)
  }
  const lastView = addMonths(view, monthsShown - 1)
  const canGoBack = !disabled && (!minDate || monthsBetween(minDate, view) > 0)
  const canGoOn = !disabled && (!maxDate || monthsBetween(lastView, maxDate) > 0)

  const arrow = (step: -1 | 1, label: string, icon: string) => (
    <button
      type="button"
      className={clsx('date-calendar__navigation', {
        'date-calendar__navigation--previous': step < 0,
        'date-calendar__navigation--next': step > 0,
      })}
      aria-label={label}
      onClick={(event) => {
        if (document.activeElement === event.currentTarget) focusDay.current = 'ifLost'
        showMonths(step)
      }}
    >
      <Icon icon={icon} aria-hidden />
    </button>
  )

  const handleDayKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    onKeyDown?.(event)
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!isDisabled(tabDay)) onPick(tabDay, event)
      return
    }
    const next = moveDay(tabDay, event, weekStartsOn, limits)
    if (!next) return
    event.preventDefault()
    setActive(next)
    setPreview(next)
    // as few months further as needed
    const months = monthsBetween(view, next)
    if (months < 0) setView(startOfMonth(next))
    else if (months >= monthsShown) setView(addMonths(view, months - monthsShown + 1))
    focusDay.current = 'moved'
  }

  // the day that takes Tab: always one in view
  const tabDay = isInView(active) ? active : view

  const isPicking = !!selectsRange && !!startDate && !endDate
  const rangeEnd = isPicking
    ? preview && dayNumber(preview) > dayNumber(startDate)
      ? preview
      : startDate
    : endDate

  const renderDay = (day: Date, month: Date, isRepeated: boolean) => {
    const isOutside = monthsBetween(month, day) !== 0
    // beside another month in view its days are not shown twice
    if (isOutside && isRepeated)
      return (
        <div
          key={dayNumber(day)}
          role="gridcell"
          className="date-calendar__day date-calendar__day--outside-month date-calendar__day--empty"
        />
      )
    const isDayUnavailable = isDisabled(day)
    const isSelected = isSameDay(day, selected)
    const isInRange =
      !!startDate &&
      !!rangeEnd &&
      dayNumber(day) >= dayNumber(startDate) &&
      dayNumber(day) <= dayNumber(rangeEnd)
    const isToday = isSameDay(day, today)
    return (
      <div
        key={dayNumber(day)}
        role="gridcell"
        tabIndex={!isOutside && isSameDay(day, tabDay) ? 0 : -1}
        aria-label={`${isDayUnavailable ? 'Not available' : 'Choose'} ${formatDate(
          day,
          'EEEE, MMMM do, yyyy',
        )}`}
        aria-selected={isSelected || (isInRange && (!isPicking || isSameDay(day, startDate)))}
        aria-disabled={isDayUnavailable}
        aria-current={isToday ? 'date' : undefined}
        className={clsx('date-calendar__day', {
          'date-calendar__day--outside-month': isOutside,
          'date-calendar__day--disabled': isDayUnavailable,
          'date-calendar__day--today': isToday,
          'date-calendar__day--selected': isSelected,
          'date-calendar__day--in-range': isInRange,
          'date-calendar__day--range-start': isInRange && isSameDay(day, startDate),
          'date-calendar__day--range-end': isInRange && isSameDay(day, rangeEnd),
        })}
        onClick={(event) => {
          if (isDayUnavailable) return
          setActive(day)
          setPreview(day)
          // a day of the next month: the calendar goes there, and the focus with it
          if (document.activeElement === event.currentTarget) focusDay.current = 'moved'
          onPick(day, event)
        }}
        onMouseEnter={isPicking ? () => setPreview(day) : undefined}
        onKeyDown={handleDayKeyDown}
      >
        {day.getDate()}
      </div>
    )
  }

  return (
    <Styled.Calendar ref={root} className={clsx('date-calendar', className)}>
      <div className="date-calendar__months">
        {canGoBack && arrow(-1, 'Previous Month', 'chevron_left')}
        {canGoOn && arrow(1, 'Next Month', 'chevron_right')}
        {Array.from({ length: monthsShown }, (_, index) => {
          const month = addMonths(view, index)
          const labelId = `${id}-month-${index}`
          return (
            <div key={index} className="date-calendar__month-container">
              <div id={labelId} aria-live="polite" className="date-calendar__current-month">
                {formatDate(month, 'MMMM')} {month.getFullYear()}
              </div>
              <div
                role="grid"
                aria-labelledby={labelId}
                className="date-calendar__month"
                onMouseLeave={() => setPreview(null)}
              >
                <div role="row" className="date-calendar__week date-calendar__day-names">
                  {Array.from({ length: 7 }, (_, i) => {
                    const name = WEEKDAY_NAMES[(i + weekStartsOn) % 7]
                    return (
                      <div
                        key={name}
                        role="columnheader"
                        aria-label={name}
                        className="date-calendar__day-name"
                      >
                        {name.slice(0, 2)}
                      </div>
                    )
                  })}
                </div>
                {monthWeeks(month, weekStartsOn).map((week) => (
                  <div key={dayNumber(week[0])} role="row" className="date-calendar__week">
                    {week.map((day) =>
                      renderDay(
                        day,
                        month,
                        monthsBetween(month, day) < 0 ? index > 0 : index < monthsShown - 1,
                      ),
                    )}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {children}
    </Styled.Calendar>
  )
}
