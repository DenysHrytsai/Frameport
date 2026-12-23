// "1.8 MB", "240 KB".
export function size(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

// "3 pages", "1 overlay".
export function count(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const day = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' })

// "2 hours ago", "yesterday", then a date: "Dec 12".
export function ago(date: string | Date) {
  const minutes = Math.round((new Date(date).getTime() - Date.now()) / 60_000)
  if (minutes > -1) return 'just now'
  if (minutes > -60) return relative.format(minutes, 'minute')
  if (minutes > -24 * 60) return relative.format(Math.round(minutes / 60), 'hour')
  if (minutes > -48 * 60) return relative.format(-1, 'day')
  return day.format(new Date(date))
}

const dayAndYear = new Intl.DateTimeFormat('en', { dateStyle: 'medium' })

// "Dec 9, 2026".
export function fullDate(date: string | Date) {
  return dayAndYear.format(new Date(date))
}
