import { useEffect, useRef } from 'react'
import { createRenderer } from '../lib/renderer.js'

function canvasLabel(status, modeLabel, mirror) {
  if (status === 'live') {
    return `Live camera preview, ${modeLabel} mode${mirror ? ', mirrored' : ''}`
  }
  if (status === 'stopped') return 'Last camera frame'
  return 'Camera preview, camera off'
}

function Stage({ stageRef, videoRef, status, error, settings, modeLabel, isFullscreen, onExitFullscreen }) {
  const canvasRef = useRef(null)
  const settingsRef = useRef(settings)

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    const canvas = canvasRef.current
    if (status === 'stopped') return undefined
    if (status !== 'live') {
      canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
      return undefined
    }

    const video = videoRef.current
    const draw = createRenderer(canvas)
    let frameId = requestAnimationFrame(function loop(time) {
      frameId = requestAnimationFrame(loop)
      draw(video, settingsRef.current, time)
    })
    return () => cancelAnimationFrame(frameId)
  }, [status, videoRef])

  return (
    <div className="stage" ref={stageRef}>
      <video ref={videoRef} className="stage-source" muted playsInline aria-hidden="true" tabIndex={-1} />
      <canvas
        ref={canvasRef}
        className={`stage-canvas${settings.mirror ? ' is-mirrored' : ''}${status === 'stopped' ? ' is-leaving' : ''}`}
        role="img"
        aria-label={canvasLabel(status, modeLabel, settings.mirror)}
      />
      <div className="stage-message" role="status">
        {status === 'idle' && <p>The camera is off. Start it to see yourself here.</p>}
        {status === 'starting' && (
          <p>Starting the camera. If your browser asks for permission, choose Allow.</p>
        )}
        {status === 'error' && <p>{error}</p>}
      </div>
      {isFullscreen && (
        <button type="button" className="stage-exit" onClick={onExitFullscreen}>
          Exit fullscreen
        </button>
      )}
    </div>
  )
}

export default Stage
