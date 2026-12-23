import { InputHTMLAttributes, ReactElement, cloneElement, forwardRef } from 'react'
import clsx from 'clsx'

export interface DateTextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** another element in place of the input, given the input's props */
  customInput?: ReactElement
}

/** the text input of InputDate, or the element given in its place */
export const DateTextInput = forwardRef<HTMLInputElement, DateTextInputProps>(
  ({ customInput = <input type="text" />, className, ...props }, ref) =>
    cloneElement(customInput, {
      ...props,
      ref,
      className: clsx(customInput.props.className, className),
    }),
)
