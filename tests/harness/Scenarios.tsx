import { useRef, useState } from 'react'
import { DateField } from '../../src/Fields'
import { DateRangeCalendar, fromDateString, toDateString } from '../../src/Inputs/DateRange'
import { InputDate, InputDateRef } from '../../src/Inputs/InputDate'

const params = new URLSearchParams(location.search)
// props from the address; days as `YYYY-MM-DD` become dates
const props = JSON.parse(params.get('props') ?? '{}', (_, value) =>
  typeof value === 'string' ? fromDateString(value) ?? value : value,
)

const text = (value: unknown): string =>
  Array.isArray(value)
    ? value.map(text).join(' to ')
    : value instanceof Date
    ? `${toDateString(value)} ${value.toTimeString().slice(0, 5)}`
    : String(value)

/** InputDate with the props of the address, between two buttons, and what it called */
const Events = () => {
  const input = useRef<InputDateRef>(null)
  const [dates, setDates] = useState<any>({})
  const [calls, setCalls] = useState<string[]>([])
  const log = (call: string) => setCalls((calls) => [...calls, call])
  return (
    <div style={{ padding: params.get('padding') ?? 0 }}>
      <button>before</button>
      <InputDate
        ref={input}
        {...props}
        {...dates}
        customInput={params.has('custom') ? <input className="custom" /> : undefined}
        onChange={(value: any) => {
          log(`change ${text(value)}`)
          setDates(
            Array.isArray(value) ? { startDate: value[0], endDate: value[1] } : { selected: value },
          )
        }}
        onSelect={(value) => log(`select ${text(value)}`)}
        onFocus={() => log('focus')}
        onBlur={() => log('blur')}
        onCalendarOpen={() => log('open')}
        onCalendarClose={() => log('close')}
      />
      <button>after</button>
      <button onClick={() => input.current?.setFocus()}>set focus</button>
      <button onClick={() => setDates({ selected: fromDateString('2025-01-02') })}>set date</button>
      <ol>
        {calls.map((call, index) => (
          <li key={index}>{call}</li>
        ))}
      </ol>
    </div>
  )
}

/** Events in a native modal dialog */
const Modal = () => (
  <dialog ref={(dialog) => dialog && !dialog.open && dialog.showModal()}>
    <Events />
  </dialog>
)

/** a small panel that scrolls and clips, with a field in it */
const Panel = () => {
  const [day, setDay] = useState('2026-12-16')
  return (
    <div data-testid="panel" style={{ width: 260, height: 120, overflow: 'auto' }}>
      <div style={{ height: 400, paddingTop: 60 }}>
        <InputDate {...props} selected={fromDateString(day)} />
        <DateField value={day} onChange={setDay} aria-label="Day" />
      </div>
    </div>
  )
}

/** DateRangeCalendar with the props of the address, and the last range picked */
const RangeCalendar = () => {
  const [range, setRange] = useState({ from: '', to: '' })
  return (
    <>
      <DateRangeCalendar
        value={range}
        {...JSON.parse(params.get('props') ?? '{}')}
        onChange={setRange}
      />
      <output>{`${range.from} to ${range.to}`}</output>
    </>
  )
}

export const scenarios = {
  Events: { render: () => <Events /> },
  Modal: { render: () => <Modal /> },
  Panel: { render: () => <Panel /> },
  RangeCalendar: { render: () => <RangeCalendar /> },
}
