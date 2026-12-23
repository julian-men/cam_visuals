import { useEffect, useRef, useState } from 'react'
import './App.css'
import Controls from './components/Controls.jsx'
import Stage from './components/Stage.jsx'
import { useCamera } from './hooks/useCamera.js'

const MODES = [
  { id: 'clean', label: 'Clean' },
  { id: 'posterize', label: 'Posterize' },
  { id: 'rgb-split', label: 'RGB Split' },
  { id: 'trails', label: 'Motion Trails' },
]

function defaultSettings() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return {
    mode: 'clean',
    intensity: 70,
    levels: 4,
    trailAmount: reducedMotion ? 25 : 75,
    mirror: true,
    target: 'body',
  }
}

function App() {
  const stageRef = useRef(null)
  const videoRef = useRef(null)
  const fullscreenButtonRef = useRef(null)
  const [settings, setSettings] = useState(defaultSettings)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [fullscreenError, setFullscreenError] = useState('')
  const { status, error, start, stop } = useCamera(videoRef)

  const isOn = status === 'live' || status === 'starting'
  const canFullscreen = Boolean(document.fullscreenEnabled)

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  const enterFullscreen = async () => {
    setFullscreenError('')
    try {
      await stageRef.current.requestFullscreen()
    } catch {
      setFullscreenError('The browser did not allow fullscreen. Try again.')
    }
  }

  const exitFullscreen = async () => {
    await document.exitFullscreen()
    fullscreenButtonRef.current?.focus()
  }

  let cameraAction = 'Start camera'
  if (status === 'starting') cameraAction = 'Cancel'
  if (status === 'live') cameraAction = 'Stop camera'

  return (
    <div className="app">
      <header className="masthead">
        <div>
          <p className="eyebrow">Closed circuit / visual instrument</p>
          <h1>Live Camera Visual Art Studio</h1>
        </div>
        <div className="header-status">
          <span className={`signal-state ${status === 'live' ? 'is-live' : ''}`}>
            {status === 'live' ? 'SIGNAL LIVE' : status === 'starting' ? 'ACQUIRING' : 'STANDBY'}
          </span>
          <p>LOCAL FEED · NO RECORDING</p>
        </div>
      </header>

      <main>
        <div className="viewer">
          <Stage
            stageRef={stageRef}
            videoRef={videoRef}
            status={status}
            error={error}
            settings={settings}
            modeLabel={MODES.find(({ id }) => id === settings.mode).label}
            isFullscreen={isFullscreen}
            onExitFullscreen={exitFullscreen}
          />
          <div className="viewer-actions">
            <button type="button" className="primary" onClick={isOn ? stop : start}>
              {cameraAction}
            </button>
            <button
              type="button"
              ref={fullscreenButtonRef}
              disabled={!canFullscreen}
              onClick={enterFullscreen}
            >
              Present fullscreen
            </button>
            <p role="status">
              {canFullscreen ? fullscreenError : 'Fullscreen is not available in this browser.'}
            </p>
          </div>
        </div>

        <Controls
          modes={MODES}
          settings={settings}
          onChange={(change) => setSettings((current) => ({ ...current, ...change }))}
          onReset={() => setSettings(defaultSettings())}
        />
      </main>
    </div>
  )
}

export default App
