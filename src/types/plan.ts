export type PlanType = 'padel' | 'cumple' | 'espontaneo' | 'custom'

export type AvailabilityStatus = 'yes' | 'maybe' | 'no'

export type BrushMode = AvailabilityStatus | 'erase'

export type TimeSlot = 'all_day' | 'morning' | 'afternoon' | 'evening'

export interface Participant {
  id: string
  name: string
  initials: string
  color: string
  joinedAt: string
}

export interface DayVote {
  status: AvailabilityStatus
  slot?: TimeSlot
}

export interface ConfirmedDate {
  date: string // YYYY-MM-DD
  time: string // e.g., "19:30"
  note?: string
}

export interface Group {
  id: string
  name: string
  emoji: string
  color: string
  inviteCode: string
  createdAt: string
  createdBy: string
}

export const GROUP_COLOR_OPTIONS = [
  { label: 'Verde bosque', value: '#154734' },
  { label: 'Coral', value: '#D95F43' },
  { label: 'Azul océano', value: '#2E6F95' },
  { label: 'Ámbar', value: '#B87D1E' },
  { label: 'Ciruela', value: '#6E4C7A' },
  { label: 'Turquesa', value: '#2D7D6D' },
] as const

export interface Plan {
  id: string
  groupId?: string
  slug: string
  title: string
  type: PlanType
  description: string
  location?: string
  targetPeople?: number
  defaultSlot: TimeSlot
  dateRange: {
    start: string // YYYY-MM-DD
    end: string // YYYY-MM-DD
  }
  participants: Participant[]
  /** availability[participantId][dateISO] = DayVote */
  availability: Record<string, Record<string, DayVote>>
  confirmedDate?: ConfirmedDate
  rsvps: Record<string, 'going' | 'not_going'>
  createdAt: string
  createdBy: string
}

export interface DaySummary {
  dateISO: string
  yes: Participant[]
  maybe: Participant[]
  no: Participant[]
  score: number
  meetsTarget: boolean
}

export const PLAN_TYPE_META: Record<
  PlanType,
  {
    label: string
    emoji: string
    tagline: string
    defaultTarget?: number
    defaultSlot: TimeSlot
    defaultDaysAhead: number
    badgeBg: string
    badgeText: string
  }
> = {
  padel: {
    label: 'Pádel / Deporte',
    emoji: '🎾',
    tagline: 'Cupo de 4 personas · Detecta partido completo',
    defaultTarget: 4,
    defaultSlot: 'evening',
    defaultDaysAhead: 14,
    badgeBg: 'bg-[#E3F5EC]',
    badgeText: 'text-[#154734]',
  },
  cumple: {
    label: 'Cumpleaños',
    emoji: '🎂',
    tagline: 'Ventana amplia · Confirmación de asistencia',
    defaultTarget: undefined,
    defaultSlot: 'evening',
    defaultDaysAhead: 24,
    badgeBg: 'bg-[#FDF3DF]',
    badgeText: 'text-[#9A630E]',
  },
  espontaneo: {
    label: 'Plan espontáneo',
    emoji: '⚡',
    tagline: 'Próximos días · Respuesta en un toque',
    defaultTarget: 2,
    defaultSlot: 'afternoon',
    defaultDaysAhead: 6,
    badgeBg: 'bg-[#FBEAE6]',
    badgeText: 'text-[#A83B22]',
  },
  custom: {
    label: 'Plan libre',
    emoji: '✨',
    tagline: 'Cenas, escapadas o cualquier quedada',
    defaultTarget: undefined,
    defaultSlot: 'all_day',
    defaultDaysAhead: 21,
    badgeBg: 'bg-[#EFECE6]',
    badgeText: 'text-[#3D4741]',
  },
}

export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  all_day: 'Todo el día',
  morning: 'Mañana',
  afternoon: 'Tarde',
  evening: 'Noche',
}
