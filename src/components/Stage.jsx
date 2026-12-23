import { useEffect, useRef, useState } from 'react'
import { createBodyTracker } from '../lib/bodyTracker.js'
import { createLens } from '../lib/lens.js'
import { clearOverlay, drawOverlay } from '../lib/overlay.js'
import { createRenderer } from '../lib/renderer.js'
import FeedClock from './FeedClock.jsx'

function trackingMessage(tracking, target) {
  const targetName = target === 'head' ? 'head' : 'whole body'
  return {
    loading: 'Loading tracking',
    searching: 'No person detected',
    tracking: `Tracking ${targetName}`,
    'tracking-one-of-many': `Several people in view, tracking one ${targetName}`,
    'no-head': 'Person in view, head not visible',
    lost: 'Tracking lost, looking again',
    failed: 'Tracking unavailable. Restart the camera to try again.',
  }[tracking]
}

function canvasLabel(status, modeLabel, mirror) {
  if (status === 'live') {
    return `Live camera preview, ${modeLabel} mode${mirror ? ', mirrored' : ''}`
  }
  if (status === 'stopped') return 'Last camera frame'
  return 'Camera preview, camera off'
}

function Stage({ stageRef, videoRef, status, error, settings, modeLabel, isFullscreen, onExitFullscreen }) {
  const canvasRef = useRef(null)
  const overlayRef = useRef(null)
  const lensRef = useRef(null)
  const settingsRef = useRef(settings)
  const [tracking, setTracking] = useState('loading')

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    if (status === 'stopped') return undefined
    if (status !== 'live') {
      lensRef.current?.clear()
      return undefined
    }

    const canvas = canvasRef.current
    const video = videoRef.current
    const overlay = overlayRef.current
    lensRef.current ??= createLens(canvas)
    const lens = lensRef.current
    const tracker = createBodyTracker(setTracking)
    const draw = createRenderer(canvas)
    let frameId = requestAnimationFrame(function loop(time) {
      frameId = requestAnimationFrame(loop)
      const current = settingsRef.current
      const picture = draw(video, current, time)
      if (!picture) return
      lens.draw(picture)
      drawOverlay(overlay, video, tracker.update(video, time, current.target), current, lens.project)
    })
    return () => {
      cancelAnimationFrame(frameId)
      tracker.close()
      clearOverlay(overlay)
      setTracking('loading')
    }
  }, [status, videoRef])

  const isLive = status === 'live'

  return (
    <div className="stage" ref={stageRef}>
      <div className="stage-bar">
        <span className="camera-id">CAM 06</span>
        <span className={`feed-indicator${isLive ? ' is-live' : ''}`}>
          {isLive ? 'LIVE' : status === 'starting' ? 'LINKING' : 'NO SIGNAL'}
        </span>
        {isLive ? (
          <FeedClock />
        ) : (
          <div className="feed-clock" aria-hidden="true">
            <span>--/--/---- --:--:--</span>
            <span>ELAPSED --:--:--</span>
          </div>
        )}
      </div>

      <div className="stage-picture">
        <video ref={videoRef} className="stage-source" muted playsInline aria-hidden="true" tabIndex={-1} />
        <canvas
          ref={canvasRef}
          className={`stage-canvas${settings.mirror ? ' is-mirrored' : ''}${status === 'stopped' ? ' is-leaving' : ''}`}
          role="img"
          aria-label={canvasLabel(status, modeLabel, settings.mirror)}
        />
        <canvas ref={overlayRef} className="stage-overlay" aria-hidden="true" />
        <div className="stage-message" role="status">
          {status === 'idle' && <p>The camera is off. Start it to see yourself here.</p>}
          {status === 'starting' && (
            <p>Starting the camera. If your browser asks for permission, choose Allow.</p>
          )}
          {status === 'error' && <p>{error}</p>}
        </div>
      </div>

      <div className="stage-bar">
        <p className="tracking-status" role="status">
          {isLive ? trackingMessage(tracking, settings.target) : 'Tracking off'}
        </p>
        <span aria-hidden="true">{`${modeLabel} / Mirror ${settings.mirror ? 'on' : 'off'}`}</span>
        {isFullscreen && (
          <button type="button" onClick={onExitFullscreen}>
            Exit fullscreen
          </button>
        )}
      </div>
    </div>
  )
}

export default Stage
