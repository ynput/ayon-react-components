import { RefObject, useEffect, useLayoutEffect, useRef } from 'react'

/** which side of the field, and which of its edges the popover lines up with (centred without one) */
export type PopoverPlacement = `${'top' | 'bottom'}${'' | '-start' | '-end'}`

interface AnchoredPopoverOptions {
  open: boolean
  /** the field it belongs to */
  anchor: RefObject<HTMLElement>
  /** the popover: an AnchoredPopover in the body, hidden until it is placed */
  popover: RefObject<HTMLElement>
  /** the pointer went down outside of both */
  onPointerDownOutside: (event: PointerEvent) => void
  placement?: PopoverPlacement
}

/** space left to the edges of the window */
const MARGIN = 8
/** space between the field and the popover */
const GAP = 4
/** events after which the field can be somewhere else */
const FIELD_MOVES = ['scroll', 'resize', 'animationend', 'transitionend']

/**
 * Keeps a popover rendered in the body by its field: under it, or above it when there is no room
 * below (the other way round for a `top` placement), else as low as fits. It moves with the field
 * when a panel scrolls.
 */
export const useAnchoredPopover = ({
  open,
  anchor,
  popover,
  onPointerDownOutside,
  placement = 'bottom-start',
}: AnchoredPopoverOptions) => {
  const place = () => {
    const box = popover.current
    if (!anchor.current || !box) return
    const [side, edge] = placement.split('-')
    const field = anchor.current.getBoundingClientRect()
    const lowest = window.innerHeight - box.offsetHeight - MARGIN
    const below = field.bottom + GAP
    const above = field.top - GAP - box.offsetHeight
    const fits = { below: below <= lowest, above: above >= MARGIN }
    const top =
      fits.above && (side === 'top' || !fits.below)
        ? above
        : fits.below
        ? below
        : Math.max(MARGIN, lowest)
    const left =
      edge === 'start'
        ? field.left
        : edge === 'end'
        ? field.right - box.offsetWidth
        : field.left + (field.width - box.offsetWidth) / 2
    box.style.top = `${top}px`
    box.style.left = `${Math.max(
      MARGIN,
      Math.min(left, window.innerWidth - box.offsetWidth - MARGIN),
    )}px`
    box.style.visibility = 'visible'
  }

  // the listeners added on opening call the latest ones
  const latest = useRef({ place, onPointerDownOutside })
  latest.current = { place, onPointerDownOutside }

  // placed once it is rendered and its size is known
  useLayoutEffect(() => {
    if (open) place()
  }, [open, placement])

  // it follows the field when a panel scrolls, the window resizes or a dialog has moved in, and its
  // own size: a month can have one week more
  useEffect(() => {
    if (!open || !popover.current) return
    const update = () => latest.current.place()
    FIELD_MOVES.forEach((type) => window.addEventListener(type, update, true))
    const observer = new ResizeObserver(update)
    // with its scrollbars: Safari first gives it one that it does not need
    observer.observe(popover.current, { box: 'border-box' })
    return () => {
      FIELD_MOVES.forEach((type) => window.removeEventListener(type, update, true))
      observer.disconnect()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (!anchor.current?.contains(target) && !popover.current?.contains(target))
        latest.current.onPointerDownOutside(event)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])
}
