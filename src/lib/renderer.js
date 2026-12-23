// Per-pixel work runs on a buffer no wider than this to hold frame rate on large displays.
const MAX_POSTERIZE_WIDTH = 960
const MAX_SPLIT = 0.04
const MAX_TRAIL_PERSISTENCE = 0.94
const TRAIL_FRAME_MS = 1000 / 30
// Blending on every refresh of a fast display makes each step too faint to
// change 8-bit pixels, which leaves permanent ghosts. Blend about 30 times a second.
const MIN_TRAIL_STEP_MS = 30

function resize(canvas, width, height) {
  if (canvas.width === width && canvas.height === height) return false
  canvas.width = width
  canvas.height = height
  return true
}

// RGB Split zooms the picture just enough that shifted channels never expose an edge.
export function imageZoom({ mode, intensity }) {
  return mode === 'rgb-split' ? 1 + 2 * MAX_SPLIT * (intensity / 100) : 1
}

// Renders the current mode to an offscreen canvas sized for view, and returns that canvas.
export function createRenderer(view) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const pixels = document.createElement('canvas')
  const pixelsCtx = pixels.getContext('2d', { willReadFrequently: true })
  const channel = document.createElement('canvas')
  const channelCtx = channel.getContext('2d')
  const trail = document.createElement('canvas')
  const trailCtx = trail.getContext('2d')
  const lut = new Uint8ClampedArray(256)
  let previousMode = null
  let trailTime = 0

  // Backing store matches the largest camera-shaped box that fits the element, in device pixels.
  function fitCanvas(video) {
    const scale =
      Math.min(view.clientWidth / video.videoWidth, view.clientHeight / video.videoHeight) *
      window.devicePixelRatio
    resize(
      canvas,
      Math.max(1, Math.round(video.videoWidth * scale)),
      Math.max(1, Math.round(video.videoHeight * scale)),
    )
  }

  function drawPosterize(video, { intensity, levels }) {
    const { width, height } = canvas
    const scale = Math.min(1, MAX_POSTERIZE_WIDTH / width)
    resize(pixels, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)))
    pixelsCtx.drawImage(video, 0, 0, pixels.width, pixels.height)

    const mix = intensity / 100
    for (let value = 0; value < 256; value += 1) {
      const stepped = (Math.round((value / 255) * (levels - 1)) / (levels - 1)) * 255
      lut[value] = value + (stepped - value) * mix
    }

    const image = pixelsCtx.getImageData(0, 0, pixels.width, pixels.height)
    const { data } = image
    for (let i = 0; i < data.length; i += 4) {
      data[i] = lut[data[i]]
      data[i + 1] = lut[data[i + 1]]
      data[i + 2] = lut[data[i + 2]]
    }
    pixelsCtx.putImageData(image, 0, 0)
    ctx.drawImage(pixels, 0, 0, width, height)
  }

  function drawRgbSplit(video, settings) {
    const { width, height } = canvas
    const offset = width * MAX_SPLIT * (settings.intensity / 100)
    const zoom = imageZoom(settings)
    const zoomedWidth = width * zoom
    const zoomedHeight = height * zoom
    const top = (height - zoomedHeight) / 2
    resize(channel, width, height)

    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'lighter'
    for (const [color, shift] of [
      ['#f00', -offset],
      ['#0f0', 0],
      ['#00f', offset],
    ]) {
      channelCtx.globalCompositeOperation = 'source-over'
      channelCtx.drawImage(video, 0, 0, width, height)
      channelCtx.globalCompositeOperation = 'multiply'
      channelCtx.fillStyle = color
      channelCtx.fillRect(0, 0, width, height)
      ctx.drawImage(channel, shift - offset, top, zoomedWidth, zoomedHeight)
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  function drawTrails(video, { intensity, trailAmount }, time) {
    const { width, height } = canvas
    const wasResized = resize(trail, width, height)
    const persistence = MAX_TRAIL_PERSISTENCE * (trailAmount / 100)
    const startFresh = wasResized || previousMode !== 'trails'
    const elapsed = time - trailTime
    if (startFresh || elapsed >= MIN_TRAIL_STEP_MS) {
      trailCtx.globalAlpha = startFresh ? 1 : 1 - persistence ** (elapsed / TRAIL_FRAME_MS)
      trailCtx.drawImage(video, 0, 0, width, height)
      trailTime = time
    }

    ctx.drawImage(video, 0, 0, width, height)
    ctx.globalAlpha = intensity / 100
    ctx.drawImage(trail, 0, 0)
    ctx.globalAlpha = 1
  }

  return function draw(video, settings, time) {
    if (!video.videoWidth || !view.clientWidth || !view.clientHeight) return null
    fitCanvas(video)

    if (settings.mode === 'posterize') drawPosterize(video, settings)
    else if (settings.mode === 'rgb-split') drawRgbSplit(video, settings)
    else if (settings.mode === 'trails') drawTrails(video, settings, time)
    else ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    previousMode = settings.mode
    return canvas
  }
}
