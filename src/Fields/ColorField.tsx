import styled from 'styled-components'
import clsx from 'clsx'
import { InputColor, InputColorProps } from '../Inputs/InputColor'
import { fieldSubmittingStyles } from './fieldStyles'
import { EMPTY_VALUE, ReadOnlyValue } from './common.styled'

const StyledColorInput = styled(InputColor)`
  --base-input-size: 32px;

  .color-picker-preview {
    margin: 0;

    .color-picker-button {
      border: none;
    }
  }

  ${fieldSubmittingStyles}
`

const Swatch = styled.span`
  width: 16px;
  height: 16px;
  margin-right: 8px;
  flex-shrink: 0;
  border-radius: var(--border-radius-m);
`

export interface ColorFieldProps
  extends Omit<InputColorProps, 'onChange' | 'onInput' | 'value' | 'format'> {
  /** Color as a hex string */
  value: string
  /** Called with each colour while it is picked, so a preview can follow it */
  onChange: (value: string) => void
  /** Called once the pick is confirmed: the picker is closed or the field loses focus */
  onCommit?: (value: string) => void
  isSubmitting?: boolean
  isReadOnly?: boolean
}

export const ColorField = ({
  value,
  onChange,
  onCommit,
  isSubmitting,
  isReadOnly,
  className,
  title,
  ...props
}: ColorFieldProps) => {
  const toHex = (next: string | number[]) => (typeof next === 'string' ? next : value)

  const handleInput: InputColorProps['onInput'] = (event) => onChange(toHex(event.target.value))

  const handleChange: InputColorProps['onChange'] = (event) => {
    const nextValue = toHex(event.target.value)
    onChange(nextValue)
    onCommit?.(nextValue)
  }

  if (isReadOnly) {
    return (
      <ReadOnlyValue className={clsx(className, 'read-only')} data-tooltip={title}>
        {value ? <Swatch style={{ backgroundColor: value }} /> : null}
        {value || EMPTY_VALUE}
      </ReadOnlyValue>
    )
  }

  return (
    <StyledColorInput
      {...props}
      value={value}
      format="hex"
      onChange={handleChange}
      onInput={handleInput}
      data-tooltip={title}
      className={clsx(className, { submitting: isSubmitting })}
    />
  )
}
