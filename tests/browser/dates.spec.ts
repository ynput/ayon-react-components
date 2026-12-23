import { Page, expect, test } from '@playwright/test'

// Wednesday
const NOW = new Date('2026-12-16T10:20:00')

const open = async (page: Page, story: string, props?: object, params = '') => {
  await page.clock.setFixedTime(NOW)
  await page.goto(
    `/?story=${story}${
      props ? `&props=${encodeURIComponent(JSON.stringify(props))}` : ''
    }${params}`,
  )
}
const field = (page: Page) => page.locator('.date-input input')
const calendar = (page: Page) => page.getByRole('dialog', { name: /^Choose/ })
/** a day by the end of its name, such as `December 16th, 2026` */
const day = (page: Page, name: string) => page.getByRole('gridcell', { name })
const calls = (page: Page) => page.locator('ol li')
const month = (page: Page) => page.locator('.date-calendar__current-month')

test.describe('InputDate', () => {
  test('opens on focus, picks a day with a click and gives the focus back', async ({ page }) => {
    await open(page, 'Test/Events', { selected: '2026-12-16' })
    await field(page).click()
    await expect(calendar(page)).toBeVisible()
    await expect(field(page)).toBeFocused()
    await expect(day(page, 'December 16th, 2026')).toHaveAttribute('aria-selected', 'true')
    await expect(day(page, 'December 16th, 2026')).toHaveAttribute('aria-current', 'date')

    await day(page, 'December 24th, 2026').click()
    await expect(calendar(page)).toBeHidden()
    await expect(field(page)).toHaveValue('24/12/2026')
    await expect(field(page)).toBeFocused()
    await expect(calls(page)).toHaveText([
      'focus',
      'open',
      'change 2026-12-24 00:00',
      'select 2026-12-24 00:00',
      'close',
    ])

    // a click opens it again; the day selected already is reported to onSelect only
    await field(page).click()
    await day(page, 'December 24th, 2026').click()
    await page.getByRole('button', { name: 'after' }).focus()
    await expect(calls(page)).toHaveText([
      /focus/,
      /open/,
      /change/,
      /select/,
      /close/,
      'open',
      'select 2026-12-24 00:00',
      'close',
      'blur',
    ])
  })

  test('the keyboard goes into the calendar, moves by day, week, month and year, and picks', async ({
    page,
  }) => {
    await open(page, 'Test/Events', { selected: '2026-12-16' })
    await page.getByRole('button', { name: 'before' }).focus()
    await field(page).focus()
    await page.keyboard.press('ArrowDown')
    await expect(day(page, 'December 16th, 2026')).toBeFocused()
    // one day takes Tab
    await expect(page.locator('.date-calendar__day[tabindex="0"]')).toHaveCount(1)
    for (const [key, name] of [
      ['ArrowLeft', 'December 15th, 2026'],
      ['ArrowDown', 'December 22nd, 2026'],
      ['Home', 'December 20th, 2026'],
      ['End', 'December 26th, 2026'],
      ['ArrowDown', 'January 2nd, 2027'],
      ['PageDown', 'February 2nd, 2027'],
      ['Shift+PageUp', 'February 2nd, 2026'],
      ['PageUp', 'January 2nd, 2026'],
      ['ArrowUp', 'December 26th, 2025'],
    ]) {
      await page.keyboard.press(key)
      await expect(day(page, name)).toBeFocused()
    }
    await expect(month(page)).toHaveText('December 2025')
    await page.keyboard.press('Space')
    await expect(field(page)).toHaveValue('26/12/2025')
    await expect(calendar(page)).toBeHidden()
    await expect(field(page)).toBeFocused()
    // never left on the way
    await expect(calls(page).filter({ hasText: 'blur' })).toHaveCount(0)
  })

  test('Tab stays in the calendar, Escape goes back to the input', async ({ page }) => {
    await open(page, 'Test/Events')
    await field(page).focus()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Previous Month' })).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(day(page, 'December 16th, 2026')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(calendar(page)).toBeHidden()
    await expect(field(page)).toBeFocused()
    await expect(field(page)).toHaveValue('')
  })

  test('Tab from the input goes on to the next field', async ({ page }) => {
    await open(page, 'Test/Events')
    await field(page).focus()
    await expect(calendar(page)).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'after' })).toBeFocused()
    await expect(calendar(page)).toBeHidden()
    await expect(calls(page)).toHaveText(['focus', 'open', 'close', 'blur'])
  })

  test('a click outside closes it', async ({ page }) => {
    await open(page, 'Test/Events')
    await field(page).focus()
    await page.keyboard.press('ArrowDown')
    await page.mouse.click(600, 600)
    await expect(calendar(page)).toBeHidden()
    await expect(field(page)).not.toBeFocused()
    await expect(calls(page)).toHaveText(['focus', 'open', 'close', 'blur'])
  })

  test('the arrows change the month, and go when there is nothing to pick there', async ({
    page,
  }) => {
    await open(page, 'Test/Events', {
      selected: '2026-12-16',
      minDate: '2026-11-10',
      maxDate: '2027-01-20',
    })
    await field(page).focus()
    await page.keyboard.press('ArrowDown')
    const next = page.getByRole('button', { name: 'Next Month' })
    await next.focus()
    await page.keyboard.press('Enter')
    await expect(month(page)).toHaveText('January 2027')
    await expect(next).toHaveCount(0)
    // the focus does not go with it
    await expect(day(page, 'January 16th, 2027')).toBeFocused()

    const late = day(page, 'January 21st, 2027')
    await expect(late).toHaveAccessibleName(/^Not available/)
    await expect(late).toHaveAttribute('aria-disabled', 'true')
    // it is not enabled: a click has to be forced
    await late.click({ force: true })
    await expect(calendar(page)).toBeVisible()
    await expect(calls(page).filter({ hasText: 'change' })).toHaveCount(0)
  })

  test('a typed date is reported once it is complete', async ({ page }) => {
    await open(page, 'Test/Events')
    await field(page).click()
    await page.keyboard.type('31/3/2027')
    await expect(field(page)).toHaveValue('31/3/2027')
    await expect(month(page)).toHaveText('March 2027')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveValue('31/03/2027')
    await expect(calls(page)).toHaveText(['focus', 'open', 'change 2027-03-31 00:00', 'close'])

    // ArrowDown goes to the date typed, a short year too
    await field(page).fill('5/4/28')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expect(day(page, 'April 5th, 2028')).toBeFocused()
  })

  test('a text that is not a date, or not one to pick, gives way to the date', async ({ page }) => {
    await open(page, 'Test/Events', { selected: '2026-12-16', maxDate: '2026-12-31' })
    for (const text of ['nope', '31/02/2026', '1/1/2027', '16/12/202']) {
      await field(page).fill(text)
      await expect(field(page)).toHaveValue(text)
      await page.getByRole('button', { name: 'after' }).focus()
      await expect(field(page)).toHaveValue('16/12/2026')
    }
    await expect(calls(page).filter({ hasText: 'change' })).toHaveCount(0)

    await field(page).fill('')
    await expect(calls(page).last()).toHaveText('change null')
    await page.getByRole('button', { name: 'after' }).focus()
    await expect(field(page)).toHaveValue('')
  })

  test('leaving the field does not report a typed date again', async ({ page }) => {
    await open(page, 'Test/Events')
    await field(page).fill('09/12/2026')
    await expect(calls(page).last()).toHaveText('change 2026-12-09 00:00')
    // changed from outside, the focus still in the field
    await page.getByRole('button', { name: 'set date' }).dispatchEvent('click')
    await page.keyboard.press('Tab')
    await expect(field(page)).toHaveValue('02/01/2025')
    await expect(calls(page).filter({ hasText: 'change' })).toHaveCount(1)
  })

  test('Enter on a text that is not a date does not confirm the dialog', async ({ page }) => {
    await open(page, 'InputDate/InDialog')
    await page.getByRole('button', { name: 'Open dialog' }).click()
    await expect(calendar(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await page.keyboard.type('nope')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveValue('')
    await expect(page.locator('.dialog')).toBeVisible()
  })

  test('days can be clicked in a native modal dialog', async ({ page }) => {
    await open(page, 'Test/Modal')
    await field(page).click()
    await day(page, 'December 24th, 2026').click()
    await expect(field(page)).toHaveValue('24/12/2026')
  })

  test('is cleared with its button', async ({ page }) => {
    await open(page, 'InputDate/Clearable')
    await expect(field(page)).toHaveAttribute('placeholder', 'Pick a date')
    await expect(page.getByRole('button', { name: 'Clear' })).toHaveCount(0)
    await field(page).fill('3 dec 2026')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveValue('3 Dec 2026')
    await page.getByRole('button', { name: 'Clear' }).click()
    await expect(field(page)).toHaveValue('')
    await expect(field(page)).toBeFocused()
    await expect(calendar(page)).toBeHidden()
  })

  test('picks a range with a preview, and reads a typed one', async ({ page }) => {
    await open(page, 'Test/Events', { selectsRange: true, calendarStartDay: 1 })
    await field(page).click()
    const inRange = page.locator('.date-calendar__day--in-range')
    await day(page, 'December 10th, 2026').click()
    await expect(field(page)).toHaveValue('10/12/2026 - ')
    await day(page, 'December 14th, 2026').hover()
    await expect(inRange).toHaveText(['10', '11', '12', '13', '14'])
    // before the first day: it starts there
    await day(page, 'December 8th, 2026').click()
    await expect(inRange).toHaveText(['8'])
    await day(page, 'December 9th, 2026').click()
    await expect(calendar(page)).toBeHidden()
    await expect(field(page)).toHaveValue('08/12/2026 - 09/12/2026')
    await expect(calls(page).filter({ hasText: 'change' })).toHaveText([
      'change 2026-12-10 00:00 to null',
      'change 2026-12-08 00:00 to null',
      'change 2026-12-08 00:00 to 2026-12-09 00:00',
    ])

    await field(page).fill('01/02/2027 - 03/02/2027')
    await expect(calls(page).last()).toHaveText('change 2027-02-01 00:00 to 2027-02-03 00:00')
  })

  test('picks a time', async ({ page }) => {
    await open(page, 'InputDate/WithTime')
    await field(page).click()
    await day(page, 'December 18th, 2026').click()
    await expect(field(page)).toHaveValue('18/12/2026 10:20')
    await expect(page.getByRole('option', { name: '10:00' })).toBeInViewport()
    await page.getByRole('option', { name: '11:30' }).click()
    await expect(field(page)).toHaveValue('18/12/2026 11:30')
    await expect(calendar(page)).toBeHidden()

    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('option', { name: '11:30' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('option', { name: '11:30' })).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveValue('18/12/2026 12:00')
  })

  test('Escape closes the calendar before the dialog around it, Enter picks before it confirms', async ({
    page,
  }) => {
    await open(page, 'InputDate/InDialog')
    await page.getByRole('button', { name: 'Open dialog' }).click()
    const dialog = page.locator('.dialog')
    await expect(field(page)).toBeFocused()
    await expect(calendar(page)).toBeVisible()
    // beside the field, once the dialog has zoomed in
    await expect
      .poll(async () => {
        const [box, input] = [await calendar(page).boundingBox(), await field(page).boundingBox()]
        return [Math.round(box!.x - input!.x), Math.round(box!.y - input!.y - input!.height)]
      })
      .toEqual([0, 4])

    await page.keyboard.press('Escape')
    await expect(calendar(page)).toBeHidden()
    await expect(dialog).toBeVisible()

    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(field(page)).toHaveValue('16/12/2026')
    await expect(calendar(page)).toBeHidden()
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('disabled and read only fields do not open', async ({ page }) => {
    for (const state of ['disabled', 'readOnly']) {
      await open(page, 'Test/Events', { selected: '2026-12-16', [state]: true })
      await field(page).click({ force: true })
      await page.keyboard.press('ArrowDown')
      await expect(field(page)).toHaveValue('16/12/2026')
      await expect(calendar(page)).toHaveCount(0)
    }
  })

  test('coming back to the browser window does not open it again', async ({ page }) => {
    await open(page, 'Test/Events')
    await field(page).focus()
    await page.keyboard.press('Escape')
    // simulated: the events of a window that loses and gets the focus, the input staying active
    await field(page).evaluate((input) => {
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
      input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    })
    await page.keyboard.press('Shift')
    await expect(calendar(page)).toHaveCount(0)
    await expect(calls(page)).toHaveText(['focus', 'open', 'close'])
  })

  test('takes several formats, and another element as input', async ({ page }) => {
    await open(page, 'Test/Events', { dateFormat: ['MM/dd/yyyy', 'd MMM yyyy'] }, '&custom=1')
    const custom = page.locator('.date-input input.custom')
    for (const [text, value] of [
      ['12/3/2026', '12/03/2026'],
      ['4 Dec 2026', '12/04/2026'],
      ['2026-12-05', '12/05/2026'],
      // month first: not the 25th of a 12th month
      ['12/25/26', '12/25/2026'],
      ['25/12', '12/25/2026'],
    ]) {
      await custom.fill(text)
      await page.keyboard.press('Enter')
      await expect(custom).toHaveValue(value)
    }
    await expect(calls(page).filter({ hasText: 'change' })).toHaveCount(4)
  })

  test('setFocus of its ref focuses the input', async ({ page }) => {
    await open(page, 'Test/Events')
    await page.getByRole('button', { name: 'set focus' }).click()
    await expect(field(page)).toBeFocused()
  })
})

test.describe('the popover', () => {
  test('is above a field at the bottom of the window, and stays in the window', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 500, height: 600 })
    await open(page, 'Test/Events', {}, '&padding=500px 0 0 250px')
    await field(page).click()
    const input = (await field(page).boundingBox())!
    /** from the calendar to the field under it */
    const gap = async () => {
      const box = (await calendar(page).boundingBox())!
      return Math.round(input.y - box.y - box.height)
    }
    await expect.poll(gap).toBe(4)
    const box = (await calendar(page).boundingBox())!
    expect(box.x + box.width).toBeLessThanOrEqual(492)

    // a month with one week more grows upwards
    await page.getByRole('button', { name: 'Next Month' }).click()
    await expect(month(page)).toHaveText('January 2027')
    await expect.poll(gap).toBe(4)
  })

  test('is not cut by a panel that scrolls, and moves with its field', async ({ page }) => {
    await open(page, 'Test/Panel')
    for (const input of [field(page), page.getByLabel('Day', { exact: true })]) {
      await input.click()
      const before = (await calendar(page).boundingBox())!
      expect(before.height).toBeGreaterThan(200)
      await page.getByTestId('panel').evaluate((panel) => (panel.scrollTop += 20))
      await expect.poll(async () => (await calendar(page).boundingBox())!.y).toBe(before.y - 20)
      await page.keyboard.press('Escape')
      await expect(calendar(page)).toBeHidden()
    }
  })
})

test.describe('DateRangeCalendar', () => {
  test('two clicks give a range, across the months shown', async ({ page }) => {
    await open(page, 'Test/RangeCalendar')
    await expect(month(page)).toHaveText(['December 2026', 'January 2027'])
    await day(page, 'December 30th, 2026').click()
    await expect(page.locator('output')).toHaveText('to')
    await day(page, 'January 2nd, 2027').hover()
    // no day twice
    await expect(page.locator('.date-calendar__day--in-range')).toHaveText(['30', '31', '1', '2'])
    await day(page, 'January 2nd, 2027').click()
    await expect(page.locator('output')).toHaveText('2026-12-30 to 2027-01-02')
    await expect(month(page)).toHaveText(['December 2026', 'January 2027'])
  })

  test('the keyboard picks a range, within the limits', async ({ page }) => {
    await open(page, 'Test/RangeCalendar', { min: '2026-12-10', max: '2027-02-03' })
    await day(page, 'December 16th, 2026').focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('PageDown')
    await page.keyboard.press('PageDown')
    await expect(day(page, 'February 3rd, 2027')).toBeFocused()
    await expect(month(page)).toHaveText(['January 2027', 'February 2027'])
    await page.keyboard.press('Enter')
    await expect(page.locator('output')).toHaveText('2026-12-16 to 2027-02-03')
  })

  for (const timezoneId of ['America/Los_Angeles', 'Pacific/Auckland']) {
    test.describe(timezoneId, () => {
      test.use({ timezoneId })
      test('gives the day clicked', async ({ page }) => {
        await open(page, 'Test/RangeCalendar', { selectsRange: false, monthsShown: 1 })
        await day(page, 'December 1st, 2026').click()
        await expect(page.locator('output')).toHaveText('2026-12-01 to 2026-12-01')
      })
    })
  }
})

test.describe('DateRangePicker', () => {
  test('opens on the choice made, Escape gives the focus back', async ({ page }) => {
    await open(page, 'DateRange/Picker')
    const button = page.getByRole('button', { name: /^Period/ })
    await button.click()
    await expect(page.getByRole('button', { name: 'Last 7 days', exact: true })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(calendar(page)).toBeHidden()
    await expect(button).toBeFocused()

    await button.click()
    await day(page, 'December 1st, 2026').click()
    await day(page, 'December 3rd, 2026').click()
    await expect(calendar(page)).toBeHidden()
    await expect(button).toHaveAccessibleName('Period: Dec 1 – Dec 3')
  })
})

test.describe('DateField', () => {
  test('ArrowDown goes into the calendar on the day typed, Enter picks it', async ({ page }) => {
    await open(page, 'Test/Panel')
    const input = page.getByLabel('Day', { exact: true })
    await input.click()
    await input.fill('16/11/2026')
    await page.keyboard.press('ArrowDown')
    const target = calendar(page).locator('.date-calendar__day[tabindex="0"]')
    await expect(target).toBeFocused()
    await expect(target).toHaveText('16')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(calendar(page)).toBeHidden()
    await expect(input).toHaveValue('17 Nov 2026')
  })
})
