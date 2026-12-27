import type { Enemy } from './types'

// The fixed-step clock counts down to the shot, then counts up from
// -LIMPET_RECOVERY. Keep the existing firing schedule separate from the
// shorter visible closing motion.
export const LIMPET_RECOVERY = 32
const OPENING = 8, EXPOSED = 38, CLOSING = 12

/** The bore is vulnerable only at full extension. The shot itself is the
 * first closing frame. Both transitions interpolate between the end poses. */
export function limpetPose(e:Pick<Enemy,'timer'|'cooldown'>) {
  const extension = e.timer < 0
    ? (CLOSING - (e.timer + LIMPET_RECOVERY)) / (CLOSING + 1)
    : 1 - (e.cooldown - EXPOSED) / (OPENING + 1)
  const open = Math.max(0,Math.min(1,extension))
  return {open,vulnerable:open===1}
}
