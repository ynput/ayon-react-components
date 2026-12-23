import styled from 'styled-components'
import { DateTextInput } from './DateTextInput'

export const Field = styled.div`
  position: relative;
  display: inline-block;

  .date-input__clear {
    position: absolute;
    top: 0;
    right: 0;
    display: flex;
    align-items: center;
    height: 100%;
    padding: 0 6px 0 0;
    border: none;
    background: transparent;
    cursor: pointer;

    .icon {
      padding: 2px;
      border-radius: 50%;
      background-color: var(--md-sys-color-surface-container-highest);
      font-size: 14px;
    }
    &:hover .icon {
      background-color: var(--md-sys-color-surface-container-highest-hover);
    }
    &:disabled {
      opacity: 0.7;
      cursor: not-allowed;
    }
  }
`

export const Input = styled(DateTextInput)`
  width: 100%;

  color: var(--md-sys-color-on-surface);
  border: 1px solid var(--md-sys-color-outline-variant);
  background-color: var(--md-sys-color-surface-container-low);
  border-radius: var(--base-input-border-radius);
  min-height: var(--base-input-size);
  max-height: var(--base-input-size);
  padding: 0 5px;

  &:focus-visible {
    outline: 1px solid var(--md-sys-color-primary);
  }

  &.error,
  &:invalid {
    border-color: var(--color-hl-error);
  }

  &:disabled {
    opacity: 0.7;
    font-style: italic;
    cursor: not-allowed;
  }
`

export const Times = styled.div`
  display: flex;
  flex-direction: column;
  width: 85px;
  border-left: 1px solid var(--md-sys-color-outline);

  .date-input__times-caption {
    height: 41px;
    line-height: 41px;
    border-bottom: 1px solid var(--md-sys-color-outline);
    font-size: 13px;
    font-weight: 700;
    text-align: center;
  }
  /* as tall as the months: its own height does not count */
  ul {
    position: relative;
    flex: 1 1 0;
    min-height: 0;
    height: 0;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    scrollbar-width: thin;
    list-style: none;
  }
  .date-input__time {
    padding: 5px 0;
    line-height: 20px;
    text-align: center;
    white-space: nowrap;
    cursor: pointer;

    &:hover {
      background-color: var(--md-sys-color-surface-container-highest);
    }
    &:focus-visible {
      outline: 2px solid var(--md-sys-color-primary);
      outline-offset: -2px;
    }
    &--selected,
    &--selected:hover {
      background-color: var(--md-sys-color-primary-container);
      color: var(--md-sys-color-on-primary-container);
      font-weight: 700;
    }
    &[aria-disabled='true'] {
      background-color: transparent;
      opacity: 0.38;
      cursor: default;
    }
  }
`
