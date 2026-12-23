import type { Meta, StoryObj } from '@storybook/react'
import { useState } from 'react'
import { InputDate } from '.'
import { Button } from '../../Buttons/Button'
import { FormRow } from '../../Layout/FormRow'
import { Dialog } from '../../Overlay/Dialog'

const meta: Meta<typeof InputDate> = {
  component: InputDate,
}

export default meta

type Story = StoryObj<typeof InputDate>

const inDays = (days: number) => {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date
}

export const Default: Story = {
  render: () => {
    const [value, setValue] = useState<Date | null>(new Date())

    return <InputDate selected={value} onChange={(d: Date | null) => setValue(d)} />
  },
}

export const Range: Story = {
  render: () => {
    const [[startDate, endDate], setRange] = useState<[Date | null, Date | null]>([
      new Date(),
      null,
    ])

    return (
      <InputDate
        selectsRange
        startDate={startDate}
        endDate={endDate}
        onChange={(range: [Date | null, Date | null]) => setRange(range)}
      />
    )
  },
}

/** empty, with a placeholder and a button to clear it once a date is set */
export const Clearable: Story = {
  render: () => {
    const [value, setValue] = useState<Date | null>(null)

    return (
      <InputDate
        selected={value}
        onChange={(d: Date | null) => setValue(d)}
        dateFormat="d MMM yyyy"
        placeholderText="Pick a date"
        isClearable
      />
    )
  },
}

/** five days back to ten days on, without weekends, weeks from Monday */
export const DisabledDays: Story = {
  render: () => {
    const [value, setValue] = useState<Date | null>(new Date())

    return (
      <InputDate
        selected={value}
        onChange={(d: Date | null) => setValue(d)}
        minDate={inDays(-5)}
        maxDate={inDays(10)}
        filterDate={(date: Date) => date.getDay() !== 0 && date.getDay() !== 6}
        calendarStartDay={1}
      />
    )
  },
}

export const WithTime: Story = {
  render: () => {
    const [value, setValue] = useState<Date | null>(new Date())

    return (
      <InputDate
        selected={value}
        onChange={(d: Date | null) => setValue(d)}
        showTimeSelect
        timeFormat="HH:mm"
        dateFormat="dd/MM/yyyy HH:mm"
      />
    )
  },
}

export const Inline: Story = {
  render: () => {
    const [value, setValue] = useState<Date | null>(new Date())

    return (
      <InputDate
        inline
        monthsShown={2}
        selected={value}
        onChange={(d: Date | null) => setValue(d)}
      />
    )
  },
}

/** Escape closes the calendar first, then the dialog */
export const InDialog: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false)
    const [value, setValue] = useState<Date | null>(null)

    return (
      <>
        <Button onClick={() => setIsOpen(true)}>Open dialog</Button>
        <Dialog
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          onConfirm={() => setIsOpen(false)}
          header="Start date"
          size="sm"
        >
          <FormRow label="Start date">
            <InputDate autoFocus selected={value} onChange={(d: Date | null) => setValue(d)} />
          </FormRow>
        </Dialog>
      </>
    )
  },
}
