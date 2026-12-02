import type { Plan } from '../types/plan'
import { parseISODate } from './dateUtils'

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function formatICSDateTime(dateISO: string, timeStr: string, addHours = 0): string {
  const d = parseISODate(dateISO)
  const [hours, minutes] = timeStr.split(':').map((v) => Number(v) || 0)
  d.setHours(hours + addHours, minutes, 0, 0)
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`
}

export function downloadICS(plan: Plan): void {
  if (!plan.confirmedDate) return
  const { date, time, note } = plan.confirmedDate
  const dtStart = formatICSDateTime(date, time || '19:00', 0)
  const dtEnd = formatICSDateTime(date, time || '19:00', 2)
  const nowStamp = `${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`

  const description = [plan.description, note ? `Nota: ${note}` : '', 'Creado con Quedamos (Calendario 2.0)']
    .filter(Boolean)
    .join('\\n')

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Quedamos//Calendario 2.0//ES',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${plan.id}@quedamos.app`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${plan.title}`,
    plan.location ? `LOCATION:${plan.location}` : '',
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean)

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${plan.slug || 'plan'}.ics`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function buildGoogleCalendarUrl(plan: Plan): string {
  if (!plan.confirmedDate) return '#'
  const { date, time, note } = plan.confirmedDate
  const start = formatICSDateTime(date, time || '19:00', 0)
  const end = formatICSDateTime(date, time || '19:00', 2)
  const details = [plan.description, note].filter(Boolean).join('\n\n')

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: plan.title,
    dates: `${start}/${end}`,
    details,
    location: plan.location || '',
  })

  return `https://calendar.google.com/calendar/render?${params.toString()}`
}
