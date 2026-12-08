import {
  collection,
  doc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  runTransaction,
  setDoc,
  deleteDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import type { AvailabilityStatus, ConfirmedDate, Participant, Plan, PlanType, TimeSlot } from '../types/plan'
import { addDays, toISODate } from '../utils/dateUtils'
import { getFirebaseDb, isFirebaseConfigured } from './firebase'
import { DEMO_GROUP_IDS } from './groupStore'

const STORAGE_PLANS_KEY = 'quedamos_plans_v4'
const STORAGE_USER_KEY = 'quedamos_user_v1'

const AVATAR_COLORS = [
  '#154734',
  '#D95F43',
  '#2E6F95',
  '#B87D1E',
  '#6E4C7A',
  '#2D7D6D',
  '#A64B3C',
]

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

export function pickColorForName(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

export function createParticipant(name: string, id?: string): Participant {
  const clean = name.trim()
  return {
    id: id || `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: clean,
    initials: getInitials(clean),
    color: pickColorForName(clean),
    joinedAt: new Date().toISOString(),
  }
}

export function isValidDisplayName(rawName: string): boolean {
  const clean = rawName.trim()
  if (clean.length < 2) return false
  const normalized = clean
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  return normalized !== 'tu'
}

export function needsUserOnboarding(user: Participant): boolean {
  return !isValidDisplayName(user.name)
}

export function loadCurrentUser(): Participant {
  try {
    const raw = localStorage.getItem(STORAGE_USER_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Participant
      // Avoid ID collisions between different phones once Firebase sync is active
      if (isFirebaseConfigured && parsed.id === 'u_me') {
        const migrated = createParticipant(parsed.name || 'Tú')
        saveCurrentUser(migrated)
        return migrated
      }
      return parsed
    }
  } catch {
    // ignore storage errors
  }
  const fallback = createParticipant('Tú')
  saveCurrentUser(fallback)
  return fallback
}

export function saveCurrentUser(user: Participant): void {
  try {
    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user))
  } catch {
    // ignore storage errors
  }
}

function buildSeedPlans(currentUser: Participant): Plan[] {
  const today = new Date()
  const d = (offset: number) => toISODate(addDays(today, offset))

  const carlos = createParticipant('Carlos', 'u_carlos')
  const lucia = createParticipant('Lucía', 'u_lucia')
  const javi = createParticipant('Javi', 'u_javi')
  const marta = createParticipant('Marta', 'u_marta')
  const pablo = createParticipant('Pablo', 'u_pablo')

  const padelPlan: Plan = {
    id: 'plan_padel_demo',
    groupId: DEMO_GROUP_IDS.barcelona,
    slug: 'padel-esta-semana',
    title: 'Pádel 2v2 · Pista indoor',
    type: 'padel',
    description: 'Buscamos hueco para echar un partido de hora y media. En cuanto seamos 4 reservamos pista.',
    location: 'Club Pádel Norte',
    targetPeople: 4,
    defaultSlot: 'evening',
    dateRange: { start: d(0), end: d(14) },
    participants: [currentUser, carlos, lucia, javi],
    availability: {
      [carlos.id]: {
        [d(1)]: { status: 'yes', slot: 'evening' },
        [d(2)]: { status: 'yes', slot: 'evening' },
        [d(3)]: { status: 'maybe', slot: 'evening' },
        [d(4)]: { status: 'yes', slot: 'evening' },
        [d(5)]: { status: 'no' },
        [d(6)]: { status: 'yes', slot: 'morning' },
        [d(8)]: { status: 'yes', slot: 'evening' },
        [d(9)]: { status: 'yes', slot: 'evening' },
        [d(11)]: { status: 'yes', slot: 'evening' },
      },
      [lucia.id]: {
        [d(2)]: { status: 'yes', slot: 'evening' },
        [d(3)]: { status: 'yes', slot: 'evening' },
        [d(4)]: { status: 'yes', slot: 'evening' },
        [d(6)]: { status: 'maybe', slot: 'morning' },
        [d(8)]: { status: 'yes', slot: 'evening' },
        [d(9)]: { status: 'yes', slot: 'evening' },
        [d(11)]: { status: 'yes', slot: 'evening' },
      },
      [javi.id]: {
        [d(2)]: { status: 'no' },
        [d(4)]: { status: 'yes', slot: 'evening' },
        [d(5)]: { status: 'yes', slot: 'afternoon' },
        [d(6)]: { status: 'yes', slot: 'morning' },
        [d(9)]: { status: 'maybe', slot: 'evening' },
        [d(11)]: { status: 'yes', slot: 'evening' },
      },
      [currentUser.id]: {
        [d(2)]: { status: 'yes', slot: 'evening' },
        [d(4)]: { status: 'yes', slot: 'evening' },
        [d(5)]: { status: 'no' },
        [d(8)]: { status: 'maybe', slot: 'evening' },
        [d(11)]: { status: 'yes', slot: 'evening' },
      },
    },
    rsvps: {},
    createdAt: new Date().toISOString(),
    createdBy: carlos.id,
  }

  const cumplePlan: Plan = {
    id: 'plan_cumple_demo',
    groupId: DEMO_GROUP_IDS.faleja,
    slug: 'cumple-marta',
    title: 'Cena Cumple de Marta',
    type: 'cumple',
    description: 'Celebramos el cumple con cena y algo después. Pintad qué viernes o sábados podéis.',
    location: 'Restaurante La Terraza',
    defaultSlot: 'evening',
    dateRange: { start: d(2), end: d(24) },
    participants: [currentUser, marta, lucia, pablo, carlos],
    availability: {
      [marta.id]: {
        [d(5)]: { status: 'yes', slot: 'evening' },
        [d(6)]: { status: 'yes', slot: 'evening' },
        [d(12)]: { status: 'yes', slot: 'evening' },
        [d(13)]: { status: 'yes', slot: 'evening' },
      },
      [lucia.id]: {
        [d(5)]: { status: 'maybe', slot: 'evening' },
        [d(6)]: { status: 'yes', slot: 'evening' },
        [d(12)]: { status: 'no' },
        [d(13)]: { status: 'yes', slot: 'evening' },
      },
      [pablo.id]: {
        [d(5)]: { status: 'yes', slot: 'evening' },
        [d(6)]: { status: 'yes', slot: 'evening' },
        [d(13)]: { status: 'yes', slot: 'evening' },
      },
      [carlos.id]: {
        [d(6)]: { status: 'yes', slot: 'evening' },
        [d(12)]: { status: 'yes', slot: 'evening' },
        [d(13)]: { status: 'maybe', slot: 'evening' },
      },
      [currentUser.id]: {
        [d(6)]: { status: 'yes', slot: 'evening' },
      },
    },
    rsvps: {},
    createdAt: new Date().toISOString(),
    createdBy: marta.id,
  }

  const espontaneoPlan: Plan = {
    id: 'plan_espontaneo_demo',
    groupId: DEMO_GROUP_IDS.pareja,
    slug: 'escapada-finde',
    title: 'Escapada y cena especial',
    type: 'espontaneo',
    description: 'Buscamos hueco esta semana para desconectar juntos.',
    location: 'Por el centro',
    targetPeople: 2,
    defaultSlot: 'afternoon',
    dateRange: { start: d(0), end: d(6) },
    participants: [currentUser, pablo],
    availability: {
      [pablo.id]: {
        [d(0)]: { status: 'yes', slot: 'afternoon' },
        [d(1)]: { status: 'yes', slot: 'afternoon' },
        [d(2)]: { status: 'maybe', slot: 'afternoon' },
      },
      [currentUser.id]: {
        [d(1)]: { status: 'yes', slot: 'afternoon' },
      },
    },
    confirmedDate: {
      date: d(1),
      time: '19:30',
      note: 'Quedamos en la plaza principal',
    },
    rsvps: {
      [pablo.id]: 'going',
      [currentUser.id]: 'going',
    },
    createdAt: new Date().toISOString(),
    createdBy: pablo.id,
  }

  return [padelPlan, cumplePlan, espontaneoPlan]
}

export function loadLocalPlans(currentUser: Participant): Plan[] {
  try {
    const raw = localStorage.getItem(STORAGE_PLANS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Plan[]
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // ignore storage errors
  }
  const seeded = buildSeedPlans(currentUser)
  saveLocalPlans(seeded)
  return seeded
}

export function saveLocalPlans(plans: Plan[]): void {
  try {
    localStorage.setItem(STORAGE_PLANS_KEY, JSON.stringify(plans))
  } catch {
    // ignore storage errors
  }
}

export function resetLocalDemoPlans(currentUser: Participant): Plan[] {
  const seeded = buildSeedPlans(currentUser)
  saveLocalPlans(seeded)
  return seeded
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as T
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        cleaned[k] = stripUndefined(v)
      }
    }
    return cleaned as T
  }
  return value
}

export function subscribeToGroupPlans(
  groupIds: string[],
  currentUser: Participant,
  onChange: (plans: Plan[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const db = getFirebaseDb()
  if (isFirebaseConfigured && db) {
    if (groupIds.length === 0) {
      onChange([])
      return () => {}
    }

    const plansByGroup = new Map<string, Plan[]>()
    const emit = () => {
      const merged: Plan[] = []
      for (const gid of groupIds) {
        const list = plansByGroup.get(gid)
        if (list) merged.push(...list)
      }
      merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      onChange(merged)
    }

    const unsubs = groupIds.map((gid) =>
      onSnapshot(
        collection(db, 'groups', gid, 'plans'),
        (snapshot) => {
          const remotePlans = snapshot.docs.map((d) => ({
            ...(d.data() as Plan),
            groupId: gid,
          }))
          plansByGroup.set(gid, remotePlans)
          emit()
        },
        (err) => {
          console.error(`[Quedamos] Error al sincronizar planes del grupo ${gid}:`, err)
          onError?.(err)
        }
      )
    )

    return () => {
      for (const u of unsubs) u()
    }
  }

  const allLocal = loadLocalPlans(currentUser)
  const allowed = new Set(groupIds)
  onChange(groupIds.length > 0 ? allLocal.filter((p) => !p.groupId || allowed.has(p.groupId)) : allLocal)
  return () => {}
}

export async function refreshGroupPlansFromServer(
  groupIds: string[],
  currentUser: Participant
): Promise<Plan[]> {
  const db = getFirebaseDb()
  if (isFirebaseConfigured && db) {
    if (groupIds.length === 0) return []
    const perGroup = await Promise.all(
      groupIds.map(async (gid) => {
        const plansCol = collection(db, 'groups', gid, 'plans')
        let snapshot
        try {
          snapshot = await getDocsFromServer(plansCol)
        } catch {
          snapshot = await getDocs(plansCol)
        }
        return snapshot.docs.map((d) => ({
          ...(d.data() as Plan),
          groupId: gid,
        }))
      })
    )
    const merged = perGroup.flat()
    merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return merged
  }
  return loadLocalPlans(currentUser)
}

export async function persistPlan(plan: Plan, allPlans: Plan[]): Promise<Plan[]> {
  const cleanPlan = stripUndefined(plan)
  const next = allPlans.some((p) => p.id === cleanPlan.id)
    ? allPlans.map((p) => (p.id === cleanPlan.id ? cleanPlan : p))
    : [cleanPlan, ...allPlans]

  const db = getFirebaseDb()
  if (isFirebaseConfigured && db) {
    if (!cleanPlan.groupId) {
      throw new Error('Todo plan debe pertenecer a un grupo antes de guardarse.')
    }
    await setDoc(doc(db, 'groups', cleanPlan.groupId, 'plans', cleanPlan.id), cleanPlan)
  } else {
    saveLocalPlans(next)
  }
  return next
}

export async function removePlan(plan: Plan, allPlans: Plan[]): Promise<Plan[]> {
  const next = allPlans.filter((p) => p.id !== plan.id)
  const db = getFirebaseDb()
  if (isFirebaseConfigured && db) {
    if (plan.groupId) {
      await deleteDoc(doc(db, 'groups', plan.groupId, 'plans', plan.id))
    }
  } else {
    saveLocalPlans(next)
  }
  return next
}

export function createNewPlanObject(params: {
  groupId: string
  title: string
  type: PlanType
  description: string
  location?: string
  targetPeople?: number
  defaultSlot: TimeSlot
  startDate: string
  endDate: string
  creator: Participant
}): Plan {
  const slugBase = params.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28)

  const id = `plan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`

  return {
    id,
    groupId: params.groupId,
    slug: `${slugBase || 'plan'}-${id.slice(-4)}`,
    title: params.title.trim(),
    type: params.type,
    description: params.description.trim(),
    location: params.location?.trim() || undefined,
    targetPeople: params.targetPeople,
    defaultSlot: params.defaultSlot,
    dateRange: {
      start: params.startDate,
      end: params.endDate,
    },
    participants: [params.creator],
    availability: {
      [params.creator.id]: {},
    },
    rsvps: {},
    createdAt: new Date().toISOString(),
    createdBy: params.creator.id,
  }
}

export async function syncParticipantProfile(
  updatedUser: Participant,
  allPlans: Plan[]
): Promise<Plan[]> {
  const cleanUser = stripUndefined(updatedUser)
  const affectedPlans: Array<{ groupId: string; planId: string }> = []

  const nextPlans = allPlans.map((plan) => {
    const isInParticipants = plan.participants.some((p) => p.id === cleanUser.id)
    const hasActivity =
      Boolean(plan.availability[cleanUser.id]) ||
      Boolean(plan.rsvps[cleanUser.id]) ||
      plan.createdBy === cleanUser.id

    if (!isInParticipants && !hasActivity) return plan

    if (plan.groupId) {
      affectedPlans.push({ groupId: plan.groupId, planId: plan.id })
    }
    const participants = isInParticipants
      ? plan.participants.map((p) =>
          p.id === cleanUser.id
            ? { ...p, name: cleanUser.name, initials: cleanUser.initials, color: cleanUser.color }
            : p
        )
      : [...plan.participants, cleanUser]

    return { ...plan, participants }
  })

  if (affectedPlans.length === 0) return allPlans

  const db = getFirebaseDb()
  if (isFirebaseConfigured && db) {
    await Promise.all(
      affectedPlans.map(({ groupId, planId }) =>
        runTransaction(db, async (tx) => {
          const ref = doc(db, 'groups', groupId, 'plans', planId)
          const snap = await tx.get(ref)
          if (!snap.exists()) return
          const remotePlan = snap.data() as Plan
          const exists = remotePlan.participants.some((p) => p.id === cleanUser.id)
          const participants = exists
            ? remotePlan.participants.map((p) =>
                p.id === cleanUser.id
                  ? {
                      ...p,
                      name: cleanUser.name,
                      initials: cleanUser.initials,
                      color: cleanUser.color,
                    }
                  : p
              )
            : [...remotePlan.participants, cleanUser]
          tx.update(ref, { participants: stripUndefined(participants) })
        })
      )
    )
  } else {
    saveLocalPlans(nextPlans)
  }

  return nextPlans
}

export function updateParticipantVote(
  plan: Plan,
  user: Participant,
  dateISO: string,
  status: AvailabilityStatus | null,
  slot?: TimeSlot
): Plan {
  const exists = plan.participants.some((p) => p.id === user.id)
  const participants = exists
    ? plan.participants.map((p) =>
        p.id === user.id
          ? { ...p, name: user.name, initials: user.initials, color: user.color }
          : p
      )
    : [...plan.participants, user]

  const userVotes = { ...plan.availability[user.id] }
  if (status === null) {
    delete userVotes[dateISO]
  } else {
    userVotes[dateISO] = { status, slot: slot || plan.defaultSlot }
  }

  return {
    ...plan,
    participants,
    availability: {
      ...plan.availability,
      [user.id]: userVotes,
    },
  }
}

export function setPlanConfirmedDate(plan: Plan, confirmed: ConfirmedDate | undefined): Plan {
  const nextRsvps = { ...plan.rsvps }
  if (confirmed) {
    // Auto-mark everyone who voted 'yes' on that date as 'going' initially
    for (const p of plan.participants) {
      if (plan.availability[p.id]?.[confirmed.date]?.status === 'yes' && !nextRsvps[p.id]) {
        nextRsvps[p.id] = 'going'
      }
    }
  }
  return {
    ...plan,
    confirmedDate: confirmed,
    rsvps: confirmed ? nextRsvps : {},
  }
}

export function updatePlanRsvp(plan: Plan, user: Participant, response: 'going' | 'not_going'): Plan {
  const exists = plan.participants.some((p) => p.id === user.id)
  const participants = exists
    ? plan.participants.map((p) =>
        p.id === user.id
          ? { ...p, name: user.name, initials: user.initials, color: user.color }
          : p
      )
    : [...plan.participants, user]
  return {
    ...plan,
    participants,
    rsvps: {
      ...plan.rsvps,
      [user.id]: response,
    },
  }
}

export function removeParticipantFromPlan(plan: Plan, participantId: string): Plan {
  const nextAvailability = { ...plan.availability }
  delete nextAvailability[participantId]

  const nextRsvps = { ...plan.rsvps }
  delete nextRsvps[participantId]

  return {
    ...plan,
    participants: plan.participants.filter((p) => p.id !== participantId),
    availability: nextAvailability,
    rsvps: nextRsvps,
  }
}
