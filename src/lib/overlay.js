import { imageZoom } from './renderer.js'

const BRACKET_COLOR = '#e8f8ff'
const BACKING_COLOR = 'rgb(0 6 12 / 85%)'
const EDGE_INSET = 4

// Draws corner brackets around the tracked box on their own canvas above the picture.
// project is the lens curve, so the brackets land where the lens put the person.
export function drawOverlay(canvas, video, frame, settings, project) {
  const { clientWidth: width, clientHeight: height } = canvas
  const ratio = window.devicePixelRatio
  const pixelWidth = Math.round(width * ratio)
  const pixelHeight = Math.round(height * ratio)
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth
    canvas.height = pixelHeight
  }

  const ctx = canvas.getContext('2d')
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, width, height)
  if (!frame) return

  const { videoWidth, videoHeight } = video
  const fit = Math.min(width / videoWidth, height / videoHeight)
  const halfWidth = (videoWidth * fit) / 2
  const halfHeight = (videoHeight * fit) / 2
  const zoom = imageZoom(settings)
  const { left, top, right, bottom } = frame.box

  // The curve bends straight edges, so measure along each edge as well as at the corners.
  const points = []
  for (const x of [left, (left + right) / 2, right]) {
    for (const y of [top, (top + bottom) / 2, bottom]) {
      points.push(project(((2 * x) / videoWidth - 1) * zoom, ((2 * y) / videoHeight - 1) * zoom))
    }
  }
  const mirror = settings.mirror ? -1 : 1
  const xs = points.map(([x]) => x * mirror * halfWidth)
  const ys = points.map(([, y]) => y * halfHeight)
  const limitX = halfWidth - EDGE_INSET
  const limitY = halfHeight - EDGE_INSET
  const x1 = width / 2 + Math.max(-limitX, Math.min(...xs))
  const x2 = width / 2 + Math.min(limitX, Math.max(...xs))
  const y1 = height / 2 + Math.max(-limitY, Math.min(...ys))
  const y2 = height / 2 + Math.min(limitY, Math.max(...ys))

  const arm = Math.min(28, (x2 - x1) / 3, (y2 - y1) / 3)
  ctx.beginPath()
  for (const [x, y, dx, dy] of [
    [x1, y1, arm, arm],
    [x2, y1, -arm, arm],
    [x2, y2, -arm, -arm],
    [x1, y2, arm, -arm],
  ]) {
    ctx.moveTo(x + dx, y)
    ctx.lineTo(x, y)
    ctx.lineTo(x, y + dy)
  }

  // A dark line under the light one keeps it readable over any footage.
  ctx.globalAlpha = frame.isLost ? 0.45 : 1
  ctx.lineCap = 'square'
  ctx.strokeStyle = BACKING_COLOR
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.strokeStyle = BRACKET_COLOR
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.globalAlpha = 1
}

export function clearOverlay(canvas) {
  canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
}
