import {
  AriaAttributes,
  CSSProperties,
  ChangeEvent,
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  ReactElement,
  SyntheticEvent,
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { createPortal, flushSync } from 'react-dom'
import { Icon } from '../../Icon'
import { AnchoredPopover } from '../../helpers/AnchoredPopover.styled'
import { PopoverPlacement, useAnchoredPopover } from '../../helpers/useAnchoredPopover'
import { Calendar } from '../Calendar/Calendar'
import {
  DayLimits,
  WeekDay,
  isDayDisabled,
  startOfDay,
  validDate,
  withTimeOf,
} from '../Calendar/calendarDates'
import { formatDate, hasTime, parseDate } from '../Calendar/dateFormat'
import { fromDateString, parseTypedDate } from '../DateRange/dates'
import { TimeList } from './TimeList'
import * as Styled from './InputDate.styled'

/** what happened to change a date: a click, a key or typing; none for a time picked */
type DateEvent = SyntheticEvent<HTMLElement>

interface InputDateBaseProps extends DayLimits, AriaAttributes {
  /**
   * How the date is shown and typed, `dd/MM/yyyy` by default. Tokens: `yyyy yy`, `M MM MMM MMMM`,
   * `d dd do`, `EEE EEEE`, `H HH h hh`, `mm`, `ss`, `a`; other text in single quotes. Of several
   * formats the first is shown, and each can be typed.
   */
  dateFormat?: string | string[]
  /** a text shown instead of the date */
  value?: string | null
  /** called with each day picked in the calendar, also the one selected already */
  onSelect?: (date: Date | null, event?: DateEvent) => void
  /** the month shown when there is no date */
  openToDate?: Date
  /** months side by side, 1 by default */
  monthsShown?: number
  /** the first day of the week: 0 Sunday (default) … 6 Saturday */
  calendarStartDay?: WeekDay
  /** the calendar alone, always there, without the text input */
  inline?: boolean
  /** onChange is also called for the date selected already */
  allowSameDay?: boolean
  /** false keeps the calendar open when a date is picked */
  shouldCloseOnSelect?: boolean
  /** the calendar opens on a click or a key, not on focus */
  preventOpenOnFocus?: boolean
  /** open or closed from outside; onCalendarOpen and onCalendarClose tell when to change it */
  open?: boolean
  onCalendarOpen?: () => void
  onCalendarClose?: () => void
  /** a click outside of the input and the calendar; preventDefault keeps the calendar open */
  onClickOutside?: (event: PointerEvent) => void
  /** under the input's left edge by default; it changes sides when there is no room */
  popperPlacement?: PopoverPlacement
  popperClassName?: string
  /** the id of the element to render the calendar in, instead of the body or a modal `<dialog>` */
  portalId?: string
  /** a button to clear the date */
  isClearable?: boolean
  clearButtonTitle?: string
  placeholderText?: string
  /** an element in place of the text input, given its props */
  customInput?: ReactElement
  /** on the text input */
  className?: string
  calendarClassName?: string
  style?: CSSProperties
  /** called when the focus comes to the input, or leaves both the input and the calendar */
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  /** keys in the input and on the calendar's days */
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void
  id?: string
  name?: string
  form?: string
  title?: string
  tabIndex?: number
  autoComplete?: string
  autoFocus?: boolean
  required?: boolean
  disabled?: boolean
  readOnly?: boolean
}

interface InputDateSingleProps extends InputDateBaseProps {
  selectsRange?: false
  selected?: Date | null
  onChange?: (date: Date | null, event?: DateEvent) => void
  /** a range to highlight in the calendar */
  startDate?: Date | null
  endDate?: Date | null
  /** a list of times beside the calendar */
  showTimeSelect?: boolean
  /** the times in the list, `h:mm aa` by default */
  timeFormat?: string
  /** minutes between the times, 30 by default */
  timeIntervals?: number
  timeCaption?: string
  /** the first and last times that can be picked */
  minTime?: Date
  maxTime?: Date
}

interface InputDateRangeProps extends InputDateBaseProps {
  /** two clicks pick a range: `[start, null]` after the first one */
  selectsRange: true
  onChange?: (dates: [Date | null, Date | null], event?: DateEvent) => void
  startDate?: Date | null
  endDate?: Date | null
  selected?: Date | null
}

export type InputDateProps = InputDateSingleProps | InputDateRangeProps

export interface InputDateRef {
  input: HTMLInputElement | null
  setOpen: (open: boolean) => void
  isCalendarOpen: () => boolean
  setFocus: () => void
  setBlur: () => void
}

/** what can take the focus in the popover with Tab */
const TAB_STOPS = 'button, [tabindex="0"]'

const isSameTime = (a: Date | null, b: Date | null) => a?.getTime() === b?.getTime()

/**
 * A date typed in a text input, or picked in the calendar it opens. A date is reported as soon as
 * it is typed in full; on Enter and on leaving the field short ones are read too (`1/2/26`, `17
 * Nov`), and a text that is not a date gives way to the date selected. ArrowDown goes into the
 * calendar, Escape closes it.
 */
export const InputDate = forwardRef<InputDateRef, InputDateProps>((props, ref) => {
  const {
    dateFormat = 'dd/MM/yyyy',
    value,
    onSelect,
    openToDate,
    monthsShown,
    calendarStartDay,
    inline,
    allowSameDay,
    shouldCloseOnSelect = true,
    preventOpenOnFocus,
    open: openProp,
    onCalendarOpen,
    onCalendarClose,
    onClickOutside,
    popperPlacement,
    popperClassName,
    portalId,
    isClearable,
    clearButtonTitle,
    placeholderText,
    calendarClassName,
    onFocus,
    onBlur,
    onKeyDown,
    disabled,
    readOnly,
    minDate,
    maxDate,
    excludeDates,
    filterDate,
  } = props
  // the date as a range or a single one, null for a date that is not valid
  const selected = validDate(props.selected)
  const startDate = validDate(props.startDate)
  const endDate = validDate(props.endDate)
  const limits = {
    minDate: validDate(minDate),
    maxDate: validDate(maxDate),
    excludeDates,
    filterDate,
  }
  const time = props.selectsRange || !props.showTimeSelect ? null : props

  const field = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const popover = useRef<HTMLDivElement>(null)

  const [ownOpen, setOwnOpen] = useState(false)
  const isOpen = !inline && (openProp ?? (ownOpen && !disabled && !readOnly))
  const setOpen = (next: boolean) => {
    setOwnOpen(next)
    if (next === isOpen) return
    if (next) onCalendarOpen?.()
    else onCalendarClose?.()
  }

  // ---- the text ----

  // typed, until the field is left or a date is picked; without it the field shows the date
  const [draft, setDraftState] = useState<string | null>(null)
  // the draft now, for a blur right after a change, before the next render
  const draftNow = useRef(draft)
  const setDraft = (next: string | null) => {
    draftNow.current = next
    setDraftState(next)
  }

  const formats = Array.isArray(dateFormat) ? dateFormat : [dateFormat]
  const toText = (date: Date | null) => (date ? formatDate(date, formats[0]) : '')
  const dates = props.selectsRange
    ? startDate || endDate
      ? `${toText(startDate)} - ${toText(endDate)}`
      : ''
    : toText(selected)

  const change = (date: Date | null, event?: DateEvent) => {
    if (props.selectsRange || (isSameTime(date, selected) && !allowSameDay)) return
    props.onChange?.(date, event)
  }

  /** a typed day that can be picked; null for anything else */
  const readDay = (text: string, isDone: boolean) => {
    const reference = selected ?? new Date()
    let date: Date | null = null
    for (const format of formats) {
      const day = parseDate(text, format, { reference, isDone })
      // a date typed without a time keeps the time it has
      date ??= day && !hasTime(format) ? withTimeOf(day, selected) : day
    }
    // other ways to write a date, day first: `17 Nov`, `2026-11-17`; not `5/6` for a month first
    const isMonthFirst = /M.*d/.test(formats[0]) && /^\d{1,2}\D\d/.test(text)
    if (!date && isDone && !isMonthFirst) {
      const day = fromDateString(parseTypedDate(text))
      date = day && withTimeOf(day, selected)
    }
    return date && !isDayDisabled(date, limits) ? date : null
  }

  /** a single date, or the first and last ones of a range */
  const splitText = (text: string) =>
    (props.selectsRange ? text.split(formats[0].includes('-') ? ' - ' : '-') : [text]).map((part) =>
      part.trim(),
    )

  /** reports the date in a text, if there is one and it is not the one selected */
  const readText = (text: string, isDone: boolean, event: DateEvent) => {
    const typed = text.trim()
    if (!props.selectsRange) {
      const date = typed ? readDay(typed, isDone) : null
      if (date || !typed) change(date, event)
      return
    }
    const [startText, endText = ''] = splitText(typed)
    const start = startText ? readDay(startText, isDone) : null
    const end = endText.replace(/-$/, '') ? readDay(endText, isDone) : null
    // not in full yet, or the wrong way round
    if ((startText && !start) || (endText && !end) || (end && (!start || end < start))) return
    if (isSameTime(start, startDate) && isSameTime(end, endDate)) return
    props.onChange?.([start, end], event)
  }

  /** the draft was typed in full, so it is reported already */
  const isDraftRead = () =>
    splitText(draftNow.current ?? '').every((part) => !part || readDay(part, false))

  /** the draft read a last time and dropped: the field shows the date again */
  const finishDraft = (event: DateEvent) => {
    const text = draftNow.current
    if (text === null) return
    const isRead = isDraftRead()
    setDraft(null)
    // not twice: the date may have changed from outside since
    if (!isRead) readText(text, true, event)
  }

  // ---- the focus ----

  // moved back by the field itself: not a visit that opens the calendar
  const isReturning = useRef(false)
  const focusInput = () => {
    isReturning.current = true
    input.current?.focus({ preventScroll: true })
    isReturning.current = false
  }
  // the browser window lost the focus: it comes back to the input as it was
  const isWindowAway = useRef(false)

  const close = () => {
    if (popover.current?.contains(document.activeElement)) focusInput()
    setOpen(false)
  }

  /** the focus left the input and the calendar */
  const leave = (event: FocusEvent<HTMLElement>) => {
    finishDraft(event)
    if (isOpen) setOpen(false)
    onBlur?.(event)
  }

  useAnchoredPopover({
    open: isOpen,
    anchor: field,
    popover,
    placement: popperPlacement,
    onPointerDownOutside: (event) => {
      onClickOutside?.(event)
      if (!event.defaultPrevented) close()
    },
  })

  useImperativeHandle(ref, () => ({
    get input() {
      return input.current
    },
    setOpen,
    isCalendarOpen: () => isOpen,
    setFocus: () => input.current?.focus({ preventScroll: true }),
    setBlur: () => input.current?.blur(),
  }))

  // ---- picking ----

  const pickDay = (picked: Date, event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => {
    if (readOnly) return
    const day = withTimeOf(picked, selected ?? time?.minTime)
    setDraft(null)
    let isDone = !time
    if (props.selectsRange) {
      isDone = !!startDate && !endDate && picked >= startOfDay(startDate)
      props.onChange?.(isDone ? [startDate, day] : [day, null], event)
    } else change(day, event)
    onSelect?.(day, event)
    if (isDone && shouldCloseOnSelect) close()
  }

  const pickTime = (picked: Date) => {
    if (readOnly) return
    setDraft(null)
    change(picked)
    if (shouldCloseOnSelect) close()
  }

  const clear = (event: MouseEvent<HTMLElement>) => {
    setDraft(null)
    if (props.selectsRange) props.onChange?.([null, null], event)
    else props.onChange?.(null, event)
    focusInput()
  }

  const calendar = (
    <Calendar
      {...limits}
      selected={selected}
      startDate={startDate}
      endDate={endDate}
      selectsRange={props.selectsRange}
      openToDate={validDate(openToDate)}
      monthsShown={monthsShown}
      weekStartsOn={calendarStartDay}
      disabled={disabled}
      onPick={pickDay}
      onKeyDown={onKeyDown}
      className={calendarClassName}
    >
      {time && (
        <TimeList
          selected={selected}
          day={selected ?? validDate(openToDate) ?? new Date()}
          format={time.timeFormat ?? 'h:mm aa'}
          interval={time.timeIntervals ?? 30}
          caption={time.timeCaption ?? 'Time'}
          minTime={time.minTime}
          maxTime={time.maxTime}
          onPick={pickTime}
        />
      )}
    </Calendar>
  )
  if (inline) return calendar

  const calendarDay = () =>
    popover.current?.querySelector<HTMLElement>('.date-calendar__day[tabindex="0"]')

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event)
    if (event.nativeEvent.isComposing) return
    const isArrow = event.key === 'ArrowDown' || event.key === 'ArrowUp'
    if (!isOpen) {
      if (event.key === 'Enter' && draftNow.current !== null) {
        // a text only read now, or not a date: a dialog around the field must not confirm the old one
        if (!isDraftRead()) event.preventDefault()
        finishDraft(event)
      } else if ((isArrow || event.key === 'Enter') && !disabled && !readOnly) {
        if (isArrow) event.preventDefault()
        setOpen(true)
      }
      return
    }
    if (isArrow) {
      event.preventDefault()
      // the calendar first goes to the date typed
      flushSync(() => finishDraft(event))
      calendarDay()?.focus({ preventScroll: true })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      // typed: that date; else the day the calendar is on
      if (draftNow.current === null) calendarDay()?.click()
      else {
        finishDraft(event)
        close()
      }
    } else if (event.key === 'Escape') {
      // only the calendar: a dialog around the field stays open
      event.preventDefault()
      event.stopPropagation()
      setDraft(null)
      close()
    } else if (event.key === 'Tab') close()
  }

  const handlePopoverKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
    }
    if (event.key !== 'Tab' || !popover.current) return
    // Tab stays in the calendar
    const stops = popover.current.querySelectorAll<HTMLElement>(TAB_STOPS)
    const [from, to] = event.shiftKey
      ? [stops[0], stops[stops.length - 1]]
      : [stops[stops.length - 1], stops[0]]
    if (document.activeElement !== from) return
    event.preventDefault()
    to.focus()
  }

  const ariaProps = Object.fromEntries(
    Object.entries(props).filter(([name]) => name.startsWith('aria-')),
  )
  const hasDate = !!(selected || startDate || endDate)

  return (
    <Styled.Field ref={field} className="date-input">
      <Styled.Input
        ref={input}
        customInput={props.customInput}
        id={props.id}
        name={props.name}
        form={props.form}
        title={props.title}
        tabIndex={props.tabIndex}
        autoComplete={props.autoComplete}
        autoFocus={props.autoFocus}
        required={props.required}
        disabled={disabled}
        readOnly={readOnly}
        placeholder={placeholderText}
        className={props.className}
        style={props.style}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        {...ariaProps}
        value={typeof value === 'string' ? value : draft ?? dates}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          setDraft(event.target.value)
          readText(event.target.value, false, event)
        }}
        onClick={() => {
          if (!disabled && !readOnly) setOpen(true)
        }}
        onFocus={(event) => {
          if (isReturning.current || isWindowAway.current) {
            isWindowAway.current = false
            return
          }
          onFocus?.(event)
          if (!preventOpenOnFocus && !readOnly) setOpen(true)
        }}
        onBlur={(event) => {
          isWindowAway.current = document.activeElement === event.target
          if (isWindowAway.current || popover.current?.contains(event.relatedTarget)) return
          leave(event)
        }}
        onKeyDown={handleInputKeyDown}
      />
      {isClearable && !readOnly && hasDate && (
        <button
          type="button"
          className="date-input__clear"
          aria-label="Clear"
          title={clearButtonTitle}
          tabIndex={-1}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={clear}
        >
          <Icon icon="close" aria-hidden />
        </button>
      )}
      {isOpen &&
        createPortal(
          <AnchoredPopover
            ref={popover}
            role="dialog"
            aria-label={props.selectsRange ? 'Choose dates' : 'Choose a date'}
            className={popperClassName}
            style={{ visibility: 'hidden' }}
            onKeyDown={handlePopoverKeyDown}
            // a click leaves the focus where it is, in the input or on a day
            onMouseDown={(event) => event.preventDefault()}
            onBlur={(event) => {
              const next = event.relatedTarget
              if (!next || popover.current?.contains(next) || field.current?.contains(next)) return
              leave(event)
            }}
          >
            {calendar}
          </AnchoredPopover>,
          (portalId && document.getElementById(portalId)) ||
            // the body is inert behind a modal <dialog>
            field.current?.closest('dialog') ||
            document.body,
        )}
    </Styled.Field>
  )
})
InputDate.displayName = 'InputDate'
