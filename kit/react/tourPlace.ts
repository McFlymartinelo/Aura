export interface Box {
  top: number
  left: number
  width: number
  height: number
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))

/** Place la bulle sous la zone montrée, au-dessus sinon, toujours à l'écran. */
export function placeTourCard(
  target: Box,
  card: Pick<Box, "width" | "height">,
  view: Pick<Box, "width" | "height">,
  gap = 16,
): { top: number; left: number } {
  const below = target.top + target.height + gap
  const above = target.top - gap - card.height
  const lowest = view.height - card.height - gap
  return {
    top: below <= lowest ? below : above >= gap ? above : Math.max(gap, lowest),
    left: clamp(
      target.left + target.width / 2 - card.width / 2,
      gap,
      Math.max(gap, view.width - card.width - gap),
    ),
  }
}
