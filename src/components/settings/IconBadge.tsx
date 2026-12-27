import { AppIcon, type IconName } from '@/components/ui/AppIcon'

/** A settings row's leading icon: the iOS app's coloured drawing, no tile behind it. */
export function IconBadge({ icon }: { icon: IconName }) {
  return <span className="grid size-8 shrink-0 place-items-center"><AppIcon name={icon} className="size-7" /></span>
}
