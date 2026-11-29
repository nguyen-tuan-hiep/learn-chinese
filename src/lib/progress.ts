/** Noon of the study day `d` falls in. A study day runs 4 a.m. to 4 a.m., as on iOS, so late-night study counts for the evening before. */
export function studyDay(d = new Date()): Date {
  const x = new Date(d)
  if (x.getHours() < 4) x.setDate(x.getDate() - 1)
  x.setHours(12, 0, 0, 0)
  return x
}

export function dateKey(d = new Date()): string {
  const x = studyDay(d), p = (n: number) => String(n).padStart(2, '0')
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`
}

/** Consecutive study days (≥1 minute) ending today, or yesterday if today has no study yet. */
export function streakFrom(days: { date: string; seconds: number }[], today = new Date()): number {
  const studied = new Set(days.filter((d) => d.seconds >= 60).map((d) => d.date))
  const cursor = new Date(today)
  if (!studied.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  let n = 0
  while (studied.has(dateKey(cursor))) {
    n++
    cursor.setDate(cursor.getDate() - 1)
  }
  return n
}
