import { useLayoutEffect, useRef } from 'react'
import { fit } from '@/lib/gfx'
import { useSettings, type MascotName } from '@/store/settings'
import { paintMascot } from './mascots'

/** Baobao's faces, as the iOS app draws them (Shared/BaobaoMark.swift). */
export type Mood = 'idle' | 'happy' | 'sad' | 'thinking' | 'starry' | 'cool'

/**
 * Baobao's moving parts, for animating it: how far each arm is raised (radians), the pleated top's stretch,
 * how far above its eyes the sunglasses sit (in the 200-point box), and how flame-lit it is (0 to 1).
 */
export interface Pose { armL?: number; armR?: number; top?: number; glassesY?: number; warmth?: number }

type Props = { mood?: Mood; pose?: Pose; blink?: boolean; className?: string; style?: React.CSSProperties }

/** The picked mascot (Settings › Appearance), or `only` this one, drawn in a canvas as on iOS. Pure: the caller animates it. */
export function Baobao({ only, mood = 'idle', pose = {}, blink = false, className = '', style }: Props & { only?: MascotName }) {
  const picked = useSettings((s) => s.mascot), look = only ?? picked
  const ref = useRef<HTMLCanvasElement>(null)
  const { armL, armR, top, glassesY, warmth } = pose
  useLayoutEffect(() => {
    const draw = () => ref.current && paintMascot(fit(ref.current, 240, 240).translate(20, 20), look, mood, blink, { armL, armR, top, glassesY, warmth })
    draw()
    const ro = new ResizeObserver(draw)
    if (ref.current) ro.observe(ref.current)
    return () => ro.disconnect()
  }, [look, mood, blink, armL, armR, top, glassesY, warmth])
  // Drawn a little past its box, as the SVG's overflow is visible: a raised arm or a tail stays whole.
  // `relative` only when the caller does not place it: with both, `relative` won and the mascot pushed its neighbours.
  return <span aria-hidden="true" className={`${/(^|\s)(absolute|fixed)(\s|$)/.test(className) ? '' : 'relative'} inline-block ${className}`} style={style}>
    <canvas ref={ref} className="absolute -inset-[10%] size-[120%]" />
  </span>
}
