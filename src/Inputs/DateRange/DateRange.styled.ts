import styled from 'styled-components'
import { AnchoredPopover } from '../../helpers/AnchoredPopover.styled'
import { bodyMedium, titleSmall } from '../../theme'

/** days that can be picked */
const HOVER = ":where(:not([aria-disabled='true'])):hover"

/**
 * The dates as one field, like AYON's dropdowns: the popover's button, then the arrows. One width
 * for every range, so the arrows stay put.
 */
export const Field = styled.div`
  position: relative;
  display: flex;
  align-items: stretch;
  width: 272px;
  max-width: 100%;
  height: 32px;
  box-sizing: border-box;
  border: 1px solid var(--md-sys-color-outline-variant);
  border-radius: var(--border-radius-m);
  background-color: var(--md-sys-color-surface-container-low);
  overflow: hidden;

  .arrow {
    flex-shrink: 0;
    width: 28px;
    min-width: 0;
    height: auto;
    padding: 0;
    border-radius: 0;
    border-left: 1px solid var(--md-sys-color-outline-variant);

    .icon {
      font-size: 18px;
    }
  }
`

export const FieldButton = styled.button`
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  padding: 0 10px 0 8px;
  ${bodyMedium}
  color: var(--md-sys-color-on-surface);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: pointer;

  &:hover,
  &.open {
    background-color: var(--md-sys-color-surface-container-low-hover);
  }
  &:focus-visible {
    outline: 2px solid var(--md-sys-color-primary);
    outline-offset: -2px;
  }
  .icon {
    flex-shrink: 0;
    font-size: 18px;
    color: var(--md-sys-color-on-surface-variant);
  }
  &.highlighted .icon {
    color: var(--md-sys-color-primary);
  }
  &:disabled {
    cursor: not-allowed;
    opacity: 0.7;
  }
  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`

/** typed dates: the icon (it opens the popover), then the text input */
export const FieldTyping = styled.div`
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  ${bodyMedium}
  color: var(--md-sys-color-on-surface);

  &:hover,
  &.open {
    background-color: var(--md-sys-color-surface-container-low-hover);
  }
  &:focus-within {
    box-shadow: inset 0 0 0 1px var(--md-sys-color-primary);
  }

  input {
    all: unset;
    box-sizing: border-box;
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0 10px;
    font-variant-numeric: tabular-nums;

    &::placeholder {
      color: var(--md-sys-color-outline);
    }
    &:disabled {
      cursor: not-allowed;
    }
  }
  .error & input {
    color: var(--md-sys-color-error);
  }
`

/** on a menu's surface */
export const Popover = styled(AnchoredPopover)`
  border-radius: 8px;
  background-color: var(--md-sys-color-surface-container-high);
  box-shadow: 0 4px 16px #00000066;
`

/**
 * The presets beside a calendar flat on the surface, with round days. Doubled class (&&): above the
 * calendar's own styles.
 */
export const Calendar = styled.div`
  display: flex;
  color: var(--md-sys-color-on-surface);

  ul {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0;
    padding: 8px;
    list-style: none;
    border-right: 1px solid var(--md-sys-color-outline-variant);
  }
  ul button {
    all: unset;
    box-sizing: border-box;
    display: block;
    width: 100%;
    padding: 6px 12px;
    white-space: nowrap;
    border-radius: var(--border-radius-m);
    ${bodyMedium}
    cursor: pointer;

    &:hover {
      background-color: var(--md-sys-color-surface-container-high-hover);
    }
    &:focus-visible {
      outline: 2px solid var(--md-sys-color-primary);
      outline-offset: -2px;
    }
    &.selected {
      background-color: var(--md-sys-color-primary-container);
      color: var(--md-sys-color-on-primary-container);
    }
  }

  && {
    .date-calendar {
      border: none;
      background: transparent;
    }
    .date-calendar__months {
      gap: 16px;
      padding: 8px 12px 12px;
    }
    .date-calendar__month-container {
      padding: 0 7px;
    }
    .date-calendar__current-month {
      height: auto;
      padding-top: 6px;
      border: none;
      ${titleSmall}
    }
    .date-calendar__month {
      padding: 0 0 7px;
    }

    .date-calendar__navigation {
      top: 8px;
    }
    .date-calendar__navigation--previous {
      left: 12px;
    }
    .date-calendar__navigation--next {
      right: 12px;
    }

    .date-calendar__day-names {
      margin-top: 15px;
    }
    .date-calendar__day-name {
      color: var(--md-sys-color-on-surface-variant);
    }
    .date-calendar__day-name,
    .date-calendar__day {
      width: 32px;
      line-height: 32px;
      margin: 1px 0;
    }

    .date-calendar__day {
      ${bodyMedium}
      line-height: 32px;
      border-radius: 50%;
      background: transparent;
      box-shadow: none;
      color: var(--md-sys-color-on-surface);
    }
    .date-calendar__day${HOVER} {
      background-color: var(--md-sys-color-surface-container-highest);
    }
    .date-calendar__day:focus-visible {
      outline-offset: -2px;
    }
    .date-calendar__day--outside-month {
      color: var(--md-sys-color-outline);
    }
    .date-calendar__day--today {
      font-weight: 600;
      color: var(--md-sys-color-primary);
    }

    /* the days between: a band across */
    .date-calendar__day--in-range {
      border-radius: 0;
      background: var(--md-sys-color-primary-container);
      color: var(--md-sys-color-on-primary-container);
    }
    .date-calendar__day--in-range${HOVER} {
      background: var(--md-sys-color-primary-container-hover);
    }

    /* the first and last days: full circles, the band running on from behind them, no hover */
    .date-calendar__day--range-start,
    .date-calendar__day--range-end {
      /* a pixel to fade over: a hard stop leaves the edge jagged */
      --circle: radial-gradient(
        circle closest-side,
        var(--md-sys-color-primary) calc(100% - 1px),
        transparent 100%
      );
      color: var(--md-sys-color-on-primary);
    }
    .date-calendar__day--range-start,
    .date-calendar__day--range-start${HOVER} {
      background: var(--circle),
        linear-gradient(to right, transparent 50%, var(--md-sys-color-primary-container) 50%);
    }
    .date-calendar__day--range-end,
    .date-calendar__day--range-end${HOVER} {
      background: var(--circle),
        linear-gradient(to left, transparent 50%, var(--md-sys-color-primary-container) 50%);
    }
    .date-calendar__day--range-start.date-calendar__day--range-end,
    .date-calendar__day--range-start.date-calendar__day--range-end${HOVER} {
      background: var(--circle);
    }
  }
`
