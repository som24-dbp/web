const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  weekday: 'short',
  day: 'numeric',
})
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

type Props = {
  now: Date
  growthPoints: number
}

export default function CampusStatus({ now, growthPoints }: Props) {
  const parts = dateFormat.formatToParts(now)
  const weekday = parts.find(({ type }) => type === 'weekday')?.value
  const day = parts.find(({ type }) => type === 'day')?.value
  const digits = String(growthPoints).padStart(8, ' ')

  return (
    <aside className="home-status" aria-label="현재 시각과 성장 포인트">
      <time className="home-status-date" dateTime={now.toISOString()}>{weekday}. {day}</time>
      <time className="home-status-time" dateTime={now.toISOString()}>{timeFormat.format(now)}</time>
      <span className="home-status-growth" role="img" aria-label={`성장 포인트 ${growthPoints}`}>
        {Array.from(digits, (digit, index) => (
          <span key={index} aria-hidden="true">{digit}</span>
        ))}
      </span>
    </aside>
  )
}
