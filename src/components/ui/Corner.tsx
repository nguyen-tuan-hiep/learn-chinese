import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** The window's top right on iPad and desktop, as the iPad top bar. Portalled: inside the page's sliding entrance (a transform)
 *  `fixed` would follow the page and jump to the corner when the slide ends. */
export const Corner = ({ children }: { children: ReactNode }) =>
  createPortal(<div className="fixed top-4 right-5 z-30 max-md:hidden">{children}</div>, document.body)
