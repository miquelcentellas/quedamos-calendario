import type { DaySummary, Plan } from '../types/plan'

const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

const MONTHS_SHORT_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
]

const WEEKDAYS_FULL_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
]

export const WEEKDAYS_SHORT_MON = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

export function toISODate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(base: Date, days: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  copy.setDate(copy.getDate() + days)
  return copy
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function formatMonthYear(year: number, monthIndex: number): string {
  const month = MONTHS_ES[monthIndex]
  return `${month.charAt(0).toUpperCase() + month.slice(1)} ${year}`
}

export function formatShortDate(iso: string): string {
  const d = parseISODate(iso)
  const wd = WEEKDAYS_FULL_ES[d.getDay()].slice(0, 3)
  return `${wd} ${d.getDate()} ${MONTHS_SHORT_ES[d.getMonth()]}`
}

export function formatLongDate(iso: string): string {
  const d = parseISODate(iso)
  return `${WEEKDAYS_FULL_ES[d.getDay()]}, ${d.getDate()} de ${MONTHS_ES[d.getMonth()]}`
}

export function isWithinRange(iso: string, start: string, end: string): boolean {
  return iso >= start && iso <= end
}

/** Returns calendar cells for a given month starting on Monday */
export function getMonthGrid(year: number, monthIndex: number): Array<{ dateISO: string; inMonth: boolean }> {
  const firstDay = new Date(year, monthIndex, 1)
  const lastDay = new Date(year, monthIndex + 1, 0)

  // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startOffset = (firstDay.getDay() + 6) % 7
  const cells: Array<{ dateISO: string; inMonth: boolean }> = []

  for (let i = startOffset; i > 0; i--) {
    const prev = addDays(firstDay, -i)
    cells.push({ dateISO: toISODate(prev), inMonth: false })
  }

  for (let day = 1; day <= lastDay.getDate(); day++) {
    cells.push({ dateISO: toISODate(new Date(year, monthIndex, day)), inMonth: true })
  }

  while (cells.length % 7 !== 0) {
    const next = addDays(lastDay, cells.length - (startOffset + lastDay.getDate()) + 1)
    cells.push({ dateISO: toISODate(next), inMonth: false })
  }

  return cells
}

export function getDatesInRange(startISO: string, endISO: string): string[] {
  const start = parseISODate(startISO)
  const end = parseISODate(endISO)
  const dates: string[] = []
  let curr = start
  while (curr <= end && dates.length < 90) {
    dates.push(toISODate(curr))
    curr = addDays(curr, 1)
  }
  return dates
}

export function getDaySummary(plan: Plan, dateISO: string): DaySummary {
  const yes = []
  const maybe = []
  const no = []

  for (const participant of plan.participants) {
    const vote = plan.availability[participant.id]?.[dateISO]
    if (!vote) continue
    if (vote.status === 'yes') yes.push(participant)
    else if (vote.status === 'maybe') maybe.push(participant)
    else if (vote.status === 'no') no.push(participant)
  }

  const meetsTarget = plan.targetPeople ? yes.length >= plan.targetPeople : yes.length > 0
  const score = yes.length * 3 + maybe.length * 1 - no.length * 1.5 + (meetsTarget && plan.targetPeople ? 5 : 0)

  return {
    dateISO,
    yes,
    maybe,
    no,
    score,
    meetsTarget,
  }
}

export function getBestDays(plan: Plan, limit = 4): DaySummary[] {
  const dates = getDatesInRange(plan.dateRange.start, plan.dateRange.end)
  const summaries = dates
    .map((iso) => getDaySummary(plan, iso))
    .filter((s) => s.yes.length > 0 || s.maybe.length > 0)

  summaries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (b.yes.length !== a.yes.length) return b.yes.length - a.yes.length
    return a.dateISO.localeCompare(b.dateISO)
  })

  return summaries.slice(0, limit)
}

export function sortPlansChronologically(plans: Plan[]): Plan[] {
  const enriched = plans.map((plan) => {
    const confirmedDate = plan.confirmedDate?.date
    const bestDay = confirmedDate ? undefined : getBestDays(plan, 1)[0]
    const effectiveDate = confirmedDate ?? bestDay?.dateISO ?? null
    const isConfirmed = Boolean(confirmedDate)
    const confirmedTime = plan.confirmedDate?.time || ''
    return { plan, effectiveDate, isConfirmed, confirmedTime }
  })

  enriched.sort((a, b) => {
    // Plans with a confirmed or voted date come before plans with no votes yet
    if (a.effectiveDate && !b.effectiveDate) return -1
    if (!a.effectiveDate && b.effectiveDate) return 1

    if (a.effectiveDate && b.effectiveDate) {
      const dateCmp = a.effectiveDate.localeCompare(b.effectiveDate)
      if (dateCmp !== 0) return dateCmp

      // On the same day, a confirmed date takes priority over a tentative top-voted day
      if (a.isConfirmed !== b.isConfirmed) return a.isConfirmed ? -1 : 1

      // If both are confirmed on the same day, order by time ascending
      if (a.isConfirmed && b.isConfirmed && a.confirmedTime !== b.confirmedTime) {
        return a.confirmedTime.localeCompare(b.confirmedTime)
      }
    } else {
      // Neither plan has votes yet: sort by their start date chronologically
      const startCmp = a.plan.dateRange.start.localeCompare(b.plan.dateRange.start)
      if (startCmp !== 0) return startCmp
    }

    return a.plan.createdAt.localeCompare(b.plan.createdAt)
  })

  return enriched.map((entry) => entry.plan)
}
