import type { ReactNode } from 'react'
import { Rise } from '@/components/ui/motion'
import { ListGroup } from '@/components/ui/ListGroup'

/** A Settings section: small secondary header and an inset-grouped list, rising in as part of a Stagger. */
export function SettingsSection({ title, footer, clip = true, "aria-busy": busy, children }: { title?: string; footer?: ReactNode; clip?: boolean; "aria-busy"?: boolean; children: ReactNode }) {
  return <Rise className={title ? 'mt-5' : 'mt-4'} aria-busy={busy}>
    {title && <h2 className="px-4 pb-2 text-subhead font-bold text-secondary-label">{title}</h2>}
    <ListGroup plain clip={clip}>{children}</ListGroup>
    {footer && <p className="px-4 pt-2 text-footnote text-secondary-label">{footer}</p>}
  </Rise>
}
