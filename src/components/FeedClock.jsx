import { useEffect, useState } from 'react'

const pad = (value) => String(value).padStart(2, '0')

function formatElapsed(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(pad).join(':')
}

// Mounted only while the camera is live, so each session starts from zero.
function FeedClock() {
  const [startedAt] = useState(() => Date.now())
  const [now, setNow] = useState(startedAt)

  useEffect(() => {
    let timer
    // Re-aim at the next whole second each time; a plain interval drifts and skips.
    const schedule = () => {
      timer = setTimeout(() => {
        setNow(Date.now())
        schedule()
      }, 1000 - (Date.now() % 1000))
    }
    schedule()
    return () => clearTimeout(timer)
  }, [])

  const date = new Date(now)
  const day = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(':')
  const elapsed = Math.max(0, Math.floor(now / 1000) - Math.floor(startedAt / 1000))

  return (
    <div className="feed-clock">
      <span>{`${day} ${time}`}</span>
      <span>{`ELAPSED ${formatElapsed(elapsed)}`}</span>
    </div>
  )
}

export default FeedClock
