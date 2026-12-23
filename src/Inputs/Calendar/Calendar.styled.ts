import styled from 'styled-components'

/** days that can be picked, without adding to the selector's weight: DateRangeCalendar restyles them */
const HOVER = ":where(:not([aria-disabled='true'])):hover"

/** the months side by side on a bordered surface, with square days */
export const Calendar = styled.div`
  display: inline-flex;
  vertical-align: top;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: 4px;
  background-color: var(--md-sys-color-surface-overlay);
  color: var(--md-sys-color-on-surface);
  user-select: none;

  .date-calendar__months {
    position: relative;
    display: flex;
  }
  .date-calendar__navigation {
    position: absolute;
    top: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: none;
    border-radius: var(--border-radius-m);
    background: transparent;
    color: var(--md-sys-color-on-surface);
    cursor: pointer;

    &:hover {
      background-color: var(--md-sys-color-surface-container-highest);
    }
    &:focus-visible {
      outline: 2px solid var(--md-sys-color-primary);
      outline-offset: -2px;
    }
  }
  .date-calendar__navigation--previous {
    left: 4px;
  }
  .date-calendar__navigation--next {
    right: 4px;
  }

  .date-calendar__current-month {
    height: 41px;
    line-height: 41px;
    border-bottom: 1px solid var(--md-sys-color-outline);
    font-size: 13px;
    font-weight: 700;
    text-align: center;
  }
  .date-calendar__month {
    padding: 2px 7px 7px;
  }
  .date-calendar__week {
    display: flex;
  }

  .date-calendar__day-name,
  .date-calendar__day {
    width: 30px;
    margin: 3px;
    border-radius: 4px;
    line-height: 30px;
    text-align: center;
  }
  .date-calendar__day {
    cursor: pointer;
  }
  .date-calendar__day${HOVER} {
    background-color: var(--md-sys-color-surface-container-highest);
  }
  .date-calendar__day:focus-visible {
    outline: 2px solid var(--md-sys-color-primary);
  }
  .date-calendar__day--empty {
    visibility: hidden;
  }

  .date-calendar__day--selected,
  .date-calendar__day--in-range {
    background-color: var(--md-sys-color-primary-container);
    color: var(--md-sys-color-on-primary-container);
    box-shadow: inset 0 0 0 1px var(--md-sys-color-on-secondary-container);
  }
  .date-calendar__day--selected${HOVER}, .date-calendar__day--in-range${HOVER} {
    background-color: var(--md-sys-color-primary-container-hover);
  }
  .date-calendar__day--today {
    background-color: var(--md-sys-color-secondary-container);
    color: var(--md-sys-color-on-secondary-container);
    font-weight: 700;
  }
  .date-calendar__day--today${HOVER} {
    background-color: var(--md-sys-color-secondary-container-hover);
  }
  .date-calendar__day--disabled {
    opacity: 0.38;
    cursor: default;
  }
`
