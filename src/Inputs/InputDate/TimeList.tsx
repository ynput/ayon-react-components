import { KeyboardEvent, useLayoutEffect, useRef, useState } from 'react'
import clsx from 'clsx'
import { withTimeOf } from '../Calendar/calendarDates'
import { formatDate } from '../Calendar/dateFormat'
import * as Styled from './InputDate.styled'

export interface TimeListProps {
  /** the time highlighted, and the day the times are of */
  selected?: Date | null
  day: Date
  format: string
  /** minutes from one time to the next */
  interval: number
  /** the list's title */
  caption: string
  /** the first and last times that can be picked, on any day */
  minTime?: Date
  maxTime?: Date
  onPick: (time: Date) => void
}

const minutes = (date: Date) => date.getHours() * 60 + date.getMinutes()

/** the times of a day, beside InputDate's calendar */
export const TimeList = ({
  selected,
  day,
  format,
  interval,
  caption,
  minTime,
  maxTime,
  onPick,
}: TimeListProps) => {
  const list = useRef<HTMLUListElement>(null)
  const times = Array.from({ length: Math.ceil(1440 / interval) }, (_, index) => {
    const time = withTimeOf(day)
    time.setHours(0, index * interval)
    return time
    // a time the clocks skip on this day becomes an hour later: listed once, at its own place
  }).filter((time, index) => minutes(time) === index * interval)
  const isDisabled = (time: Date) =>
    (!!minTime && minutes(time) < minutes(minTime)) ||
    (!!maxTime && minutes(time) > minutes(maxTime))

  /** the time that takes Tab: the one moved to, else the last before the time selected */
  const [active, setActive] = useState<number | null>(null)
  const now = minutes(selected ?? new Date())
  const tabTime = active ?? times.filter((time) => minutes(time) <= now).length - 1

  // the time selected in the middle of the list
  useLayoutEffect(() => {
    const option = list.current?.children[tabTime] as HTMLElement | undefined
    if (!list.current || !option) return
    list.current.scrollTop =
      option.offsetTop - (list.current.clientHeight - option.offsetHeight) / 2
  }, [])

  const handleKeyDown = (event: KeyboardEvent, index: number) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!isDisabled(times[index])) onPick(times[index])
      return
    }
    const next = {
      ArrowUp: index - 1,
      ArrowDown: index + 1,
      Home: 0,
      End: times.length - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    if (!times[next]) return
    setActive(next)
    ;(list.current?.children[next] as HTMLElement).focus()
  }

  return (
    <Styled.Times className="date-input__times">
      <div className="date-input__times-caption">{caption}</div>
      <ul ref={list} role="listbox" aria-label={caption}>
        {times.map((time, index) => {
          const isSelected = !!selected && minutes(selected) === minutes(time)
          return (
            <li
              key={minutes(time)}
              role="option"
              tabIndex={index === tabTime ? 0 : -1}
              aria-selected={isSelected}
              aria-disabled={isDisabled(time)}
              className={clsx('date-input__time', { 'date-input__time--selected': isSelected })}
              onClick={() => {
                if (!isDisabled(time)) onPick(time)
              }}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {formatDate(time, format)}
            </li>
          )
        })}
      </ul>
    </Styled.Times>
  )
}
