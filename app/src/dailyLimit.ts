const DAY = 24 * 60 * 60 * 1000

export function dailyLimitMessage(now = Date.now()) {
  const nextUtcDay = new Date((Math.floor(now / DAY) + 1) * DAY)
  const time = nextUtcDay.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return `Not sent: today's limit is reached. You can send more after ${time}.`
}
