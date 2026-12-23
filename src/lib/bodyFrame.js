// MediaPipe pose landmark indexes.
const NOSE = 0
const FACE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
const EARS = [7, 8]
const SHOULDERS = [11, 12]
const HIPS = [23, 24]

// A target needs clear landmarks to appear but tolerates weaker ones to stay, so it doesn't flicker.
const SHOW_VISIBILITY = 0.6
const KEEP_VISIBILITY = 0.4

const clamp = (value, max) => Math.min(max, Math.max(0, value))

function bounds(points) {
  const xs = points.map(({ x }) => x)
  const ys = points.map(({ y }) => y)
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  }
}

// Turns one person's landmarks into head and body boxes, in video pixels. head is null when the
// face is hidden. Both are estimates from joint positions, not an outline of the person.
export function frameFromLandmarks(landmarks, width, height, previous) {
  const points = landmarks.map(({ x, y, visibility }) => ({
    x: x * width,
    y: y * height,
    visibility: x < 0 || x > 1 || y < 0 || y > 1 ? 0 : visibility,
  }))
  const at = (indexes) => indexes.map((index) => points[index])
  const isVisible = (indexes, needed) => at(indexes).every(({ visibility }) => visibility >= needed)

  const hasHead = isVisible([NOSE], previous?.head ? KEEP_VISIBILITY : SHOW_VISIBILITY)
  const hasShoulders = isVisible(SHOULDERS, previous ? KEEP_VISIBILITY : SHOW_VISIBILITY)
  if (!hasHead && !hasShoulders) return null

  const nose = points[NOSE]
  const face = bounds(at(FACE))
  const shoulders = bounds(at(SHOULDERS))
  // Roughly the width of a face; every margin scales from it.
  const unit = Math.max(
    face.right - face.left,
    hasShoulders ? 0.68 * ((shoulders.top + shoulders.bottom) / 2 - nose.y) : 0,
    height * 0.03,
  )
  const clampBox = ({ left, top, right, bottom }, margin) => ({
    left: clamp(left - margin, width),
    top: clamp(top - margin, height),
    right: clamp(right + margin, width),
    bottom: clamp(bottom + margin, height),
  })

  const extent = points.filter(({ visibility }) => visibility >= KEEP_VISIBILITY)
  let head = null
  if (hasHead) {
    // The point between the ears stays near the middle of the head even in profile.
    const ears = bounds(at(EARS))
    const center = (ears.left + ears.right) / 2
    head = {
      left: center - unit,
      top: nose.y - unit * 1.35,
      right: center + unit,
      bottom: nose.y + unit,
    }
    extent.push({ x: head.left, y: head.top }, { x: head.right, y: head.bottom })
  }
  // Hips are often hidden behind a desk or below the frame; assume a typical torso length then.
  if (hasShoulders && !isVisible(HIPS, KEEP_VISIBILITY)) {
    extent.push({ x: shoulders.left, y: shoulders.bottom + unit * 3.2 })
  }

  return { head: head && clampBox(head, unit * 0.1), body: clampBox(bounds(extent), unit * 0.4) }
}
