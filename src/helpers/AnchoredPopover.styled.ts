import styled from 'styled-components'

/** a popover placed by useAnchoredPopover: in the body, above dialogs opened before it */
export const AnchoredPopover = styled.div`
  position: fixed;
  /* measured before it is placed: from the corner, so that the window's edge does not squeeze it */
  top: 0;
  left: 0;
  z-index: 1000;
  max-width: calc(100vw - 16px);
  max-height: calc(100vh - 16px);
  overflow: auto;
`
