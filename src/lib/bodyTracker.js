import wasmLoaderPath from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url'
import wasmBinaryPath from '../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url'
import { frameFromLandmarks } from './bodyFrame.js'

const MODEL_PATH = `${import.meta.env.BASE_URL}models/pose_landmarker_lite.task`
const MAX_PEOPLE = 3
const MIN_DETECT_INTERVAL_MS = 66
const HOLD_LOST_MS = 1000
// A detection further than this share of the frame width from the last one is someone else.
const MAX_JUMP = 0.3
const SMOOTHING_MS = 260

async function loadLandmarker() {
  // Loaded on demand so the page itself stays light.
  const { PoseLandmarker } = await import('@mediapipe/tasks-vision')
  const create = (delegate) =>
    PoseLandmarker.createFromOptions(
      { wasmLoaderPath, wasmBinaryPath },
      {
        baseOptions: { modelAssetPath: MODEL_PATH, delegate },
        runningMode: 'VIDEO',
        numPoses: MAX_PEOPLE,
      },
    )
  try {
    return await create('GPU')
  } catch {
    return create('CPU')
  }
}

const area = ({ left, top, right, bottom }) => (right - left) * (bottom - top)
const distance = (a, b) =>
  Math.hypot(a.left + a.right - b.left - b.right, a.top + a.bottom - b.top - b.bottom) / 2

function choosePerson(people, current, maxJump) {
  if (!current) {
    return people.reduce((best, person) => (area(person.body) > area(best.body) ? person : best))
  }
  const nearest = people.reduce((best, person) =>
    distance(person.body, current.body) < distance(best.body, current.body) ? person : best,
  )
  return distance(nearest.body, current.body) <= maxJump ? nearest : null
}

// Small changes are mostly detector noise, so they ease in slowly; large ones catch up fast.
function easeBox(from, to, elapsed, frameHeight) {
  if (!from) return { ...to }
  const eased = {}
  for (const side of ['left', 'top', 'right', 'bottom']) {
    const delta = to[side] - from[side]
    const duration = SMOOTHING_MS / (1 + (20 * Math.abs(delta)) / frameHeight)
    eased[side] = from[side] + delta * (1 - Math.exp(-elapsed / duration))
  }
  return eased
}

// onStatus receives: searching | tracking | tracking-one-of-many | no-head | lost | failed
export function createBodyTracker(onStatus) {
  let landmarker = null
  let closed = false
  let status = 'loading'
  let target = null // 'head' or 'body'
  let person = null
  let personSeen = 0
  let goal = null // latest detected box for the target
  let goalSeen = 0
  let shown = null // smoothed box on screen
  let lastUpdate = 0
  let nextDetect = 0
  let frameWidth = 0
  let frameHeight = 0

  function setStatus(next) {
    if (closed || next === status) return
    status = next
    onStatus(next)
  }

  function fail(error) {
    if (closed) return
    console.error('Body tracking failed', error)
    setStatus('failed')
    close()
  }

  function close() {
    closed = true
    person = null
    goal = null
    shown = null
    const current = landmarker
    landmarker = null
    current?.close()
  }

  loadLandmarker().then((loaded) => {
    if (closed) {
      loaded.close()
      return
    }
    landmarker = loaded
    setStatus('searching')
  }, fail)

  function detect(video, time) {
    const { landmarks } = landmarker.detectForVideo(video, time)
    const people = landmarks
      .map((points) => frameFromLandmarks(points, frameWidth, frameHeight, person))
      .filter(Boolean)
    const found = people.length > 0 ? choosePerson(people, person, frameWidth * MAX_JUMP) : null

    if (found) {
      person = found
      personSeen = time
    } else if (time - personSeen >= HOLD_LOST_MS) {
      person = null
    }

    if (found?.[target]) {
      goal = found[target]
      goalSeen = time
      setStatus(people.length > 1 ? 'tracking-one-of-many' : 'tracking')
    } else if (goal && time - goalSeen < HOLD_LOST_MS) {
      setStatus('lost')
    } else {
      goal = null
      shown = null
      setStatus(person ? 'no-head' : 'searching')
    }
  }

  // Call once per animation frame. Returns the smoothed box to draw, or null.
  function update(video, time, wantedTarget) {
    if (!landmarker || !video.videoWidth) return null

    // Rotating a phone swaps the video dimensions, which makes old positions meaningless.
    if (video.videoWidth !== frameWidth || video.videoHeight !== frameHeight) {
      frameWidth = video.videoWidth
      frameHeight = video.videoHeight
      person = null
      goal = null
      shown = null
    }

    if (wantedTarget !== target) {
      target = wantedTarget
      goal = null
      shown = null
      nextDetect = 0
    }

    if (time >= nextDetect) {
      const started = performance.now()
      try {
        detect(video, time)
      } catch (error) {
        fail(error)
        return null
      }
      // Detection blocks drawing, so slower devices get at least as much time without it.
      nextDetect = time + Math.max(MIN_DETECT_INTERVAL_MS, 2 * (performance.now() - started))
    }

    if (goal) shown = easeBox(shown, goal, time - lastUpdate, frameHeight)
    lastUpdate = time
    return shown && { box: shown, isLost: status === 'lost' }
  }

  return { update, close }
}
