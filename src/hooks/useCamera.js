import { useCallback, useEffect, useRef, useState } from 'react'

const HOLD_LAST_FRAME_MS = 900

const ERROR_MESSAGES = {
  NotAllowedError:
    'Camera access is blocked. Allow the camera for this site in your browser settings, then start again.',
  NotFoundError: 'No camera was found. Connect a camera, then start again.',
  NotReadableError:
    'The camera could not be read. Close any other app that is using it, then start again.',
}

function unsupportedMessage() {
  if (!window.isSecureContext) {
    return 'Browsers only allow camera access on a secure page. Open this page over HTTPS or on localhost.'
  }
  return 'This browser does not support camera access. Try a current version of Chrome, Edge, Firefox or Safari.'
}

// status: idle | starting | live | stopped (last frame still showing) | error
export function useCamera(videoRef) {
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const streamRef = useRef(null)
  const holdTimerRef = useRef(null)
  // Bumped on every start, stop and unmount so a late permission reply can tell it is stale.
  const requestRef = useRef(0)

  const release = useCallback(() => {
    requestRef.current += 1
    clearTimeout(holdTimerRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }, [videoRef])

  const fail = useCallback(
    (message) => {
      release()
      setError(message)
      setStatus('error')
    },
    [release],
  )

  const start = useCallback(async () => {
    release()
    if (!navigator.mediaDevices?.getUserMedia) {
      fail(unsupportedMessage())
      return
    }

    const request = requestRef.current
    setError('')
    setStatus('starting')

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      if (request !== requestRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      streamRef.current = stream
      // Fires when the device is unplugged or access is revoked, not when we call stop().
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (streamRef.current === stream) {
          fail('The camera was disconnected. Check the connection, then start again.')
        }
      })

      const video = videoRef.current
      video.srcObject = stream
      await video.play()
      if (request === requestRef.current) setStatus('live')
    } catch (startError) {
      if (request !== requestRef.current) return
      fail(
        ERROR_MESSAGES[startError.name] ??
          'The camera could not start. Check that it is connected, then start again.',
      )
    }
  }, [fail, release, videoRef])

  const stop = useCallback(() => {
    release()
    if (status === 'live') {
      setStatus('stopped')
      holdTimerRef.current = setTimeout(() => setStatus('idle'), HOLD_LAST_FRAME_MS)
    } else {
      setStatus('idle')
    }
  }, [release, status])

  useEffect(() => release, [release])

  return { status, error, start, stop }
}
