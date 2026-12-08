import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore'
import type { Group, Plan } from '../types/plan'
import { parseUrlHash } from '../utils/urlHash'
import { getFirebaseDb, isFirebaseConfigured } from './firebase'

const STORAGE_MY_GROUPS_KEY = 'quedamos_my_groups_v1'
const STORAGE_ACTIVE_GROUP_KEY = 'quedamos_active_group_v1'
const STORAGE_LOCAL_GROUPS_KEY = 'quedamos_local_groups_v1'

export const DEMO_GROUP_IDS = {
  faleja: 'grp_faleja_demo',
  pareja: 'grp_pareja_demo',
  barcelona: 'grp_barcelona_demo',
} as const

function buildDemoGroups(): Group[] {
  const now = new Date().toISOString()
  return [
    {
      id: DEMO_GROUP_IDS.faleja,
      name: 'Faleja',
      emoji: '🎉',
      color: '#154734',
      inviteCode: 'FALEJA-DEMO',
      createdAt: now,
      createdBy: 'local_admin',
    },
    {
      id: DEMO_GROUP_IDS.pareja,
      name: 'Pareja',
      emoji: '❤️',
      color: '#D95F43',
      inviteCode: 'PAREJA-DEMO',
      createdAt: now,
      createdBy: 'local_admin',
    },
    {
      id: DEMO_GROUP_IDS.barcelona,
      name: 'Barcelona',
      emoji: '🏙️',
      color: '#2E6F95',
      inviteCode: 'BCN-DEMO',
      createdAt: now,
      createdBy: 'local_admin',
    },
  ]
}

export function loadLocalGroups(): Group[] {
  try {
    const raw = localStorage.getItem(STORAGE_LOCAL_GROUPS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Group[]
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // ignore storage errors
  }
  const seeded = buildDemoGroups()
  saveLocalGroups(seeded)
  return seeded
}

export function saveLocalGroups(groups: Group[]): void {
  try {
    localStorage.setItem(STORAGE_LOCAL_GROUPS_KEY, JSON.stringify(groups))
  } catch {
    // ignore storage errors
  }
}

export function loadSavedGroupIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_MY_GROUPS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as string[]
      if (Array.isArray(parsed)) return Array.from(new Set(parsed.filter(Boolean)))
    }
  } catch {
    // ignore storage errors
  }
  return []
}

export function saveSavedGroupIds(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_MY_GROUPS_KEY, JSON.stringify(Array.from(new Set(ids))))
  } catch {
    // ignore storage errors
  }
}

export function addSavedGroupId(groupId: string): string[] {
  const current = loadSavedGroupIds()
  if (current.includes(groupId)) return current
  const next = [...current, groupId]
  saveSavedGroupIds(next)
  return next
}

export function removeSavedGroupId(groupId: string): string[] {
  const next = loadSavedGroupIds().filter((id) => id !== groupId)
  saveSavedGroupIds(next)
  return next
}

export function loadActiveGroupId(): string | null {
  try {
    return localStorage.getItem(STORAGE_ACTIVE_GROUP_KEY)
  } catch {
    return null
  }
}

export function saveActiveGroupId(groupId: string | null): void {
  try {
    if (groupId) {
      localStorage.setItem(STORAGE_ACTIVE_GROUP_KEY, groupId)
    } else {
      localStorage.removeItem(STORAGE_ACTIVE_GROUP_KEY)
    }
  } catch {
    // ignore storage errors
  }
}

function randomToken(length: number): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  const bytes = new Uint8Array(length)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  let out = ''
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length]
  }
  return out
}

function slugifyGroupName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 12) || 'grupo'
  )
}

function buildGroupObject(params: {
  name: string
  emoji: string
  color: string
  createdBy: string
}): Group {
  const cleanName = params.name.trim()
  const slug = slugifyGroupName(cleanName)
  const secretSuffix = randomToken(10)
  const codeSuffix = randomToken(4).toUpperCase()
  const codePrefix = slug.slice(0, 8).toUpperCase()
  return {
    id: `grp_${slug}_${secretSuffix}`,
    name: cleanName,
    emoji: params.emoji.trim() || '✨',
    color: params.color || '#154734',
    inviteCode: `${codePrefix}-${codeSuffix}`,
    createdAt: new Date().toISOString(),
    createdBy: params.createdBy,
  }
}

export async function fetchGroupById(groupId: string): Promise<Group | null> {
  const cleanId = groupId.trim()
  if (!cleanId) return null

  const db = getFirebaseDb()
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'groups', cleanId))
    if (!snap.exists()) return null
    return snap.data() as Group
  }

  return loadLocalGroups().find((g) => g.id === cleanId) || null
}

export async function resolveInviteInput(rawInput: string): Promise<Group | null> {
  const trimmed = rawInput.trim()
  if (!trimmed) return null

  // 1. Check if user pasted a full URL or hash containing #g=...
  const hashIdx = trimmed.indexOf('#')
  if (hashIdx >= 0) {
    const parsed = parseUrlHash(trimmed.slice(hashIdx))
    if (parsed.groupId) {
      return fetchGroupById(parsed.groupId)
    }
  }

  // 2. Direct group ID (grp_...)
  if (trimmed.startsWith('grp_')) {
    const direct = await fetchGroupById(trimmed)
    if (direct) return direct
  }

  // 3. Short invite code (e.g. FALEFA-4K8P)
  const normalizedCode = trimmed.toUpperCase().replace(/\s+/g, '')
  const db = getFirebaseDb()
  if (isFirebaseConfigured && db) {
    const codeSnap = await getDoc(doc(db, 'inviteCodes', normalizedCode))
    if (!codeSnap.exists()) return null
    const data = codeSnap.data() as { groupId?: string }
    if (!data.groupId) return null
    return fetchGroupById(data.groupId)
  }

  return (
    loadLocalGroups().find((g) => g.inviteCode.toUpperCase() === normalizedCode) || null
  )
}

export async function resolveLegacyPlanSlug(
  slug: string
): Promise<{ groupId: string; planId: string } | null> {
  const cleanSlug = slug.trim()
  if (!cleanSlug) return null

  const db = getFirebaseDb()
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'legacySlugs', cleanSlug))
      if (!snap.exists()) return null
      const data = snap.data() as { groupId?: string; planId?: string }
      if (data.groupId && data.planId) {
        return { groupId: data.groupId, planId: data.planId }
      }
    } catch {
      return null
    }
  }
  return null
}

export function subscribeToMyGroups(
  isAdmin: boolean,
  savedGroupIds: string[],
  onChange: (groups: Group[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const db = getFirebaseDb()

  if (!isFirebaseConfigured || !db) {
    onChange(loadLocalGroups())
    return () => {}
  }

  if (isAdmin) {
    return onSnapshot(
      collection(db, 'groups'),
      (snapshot) => {
        const list = snapshot.docs.map((d) => d.data() as Group)
        list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        onChange(list)
      },
      (err) => {
        console.error('[Quedamos] Error al cargar grupos (Admin):', err)
        onError?.(err)
      }
    )
  }

  if (savedGroupIds.length === 0) {
    onChange([])
    return () => {}
  }

  const groupMap = new Map<string, Group>()
  const emit = () => {
    const ordered = savedGroupIds
      .map((id) => groupMap.get(id))
      .filter((g): g is Group => Boolean(g))
    onChange(ordered)
  }

  const unsubs = savedGroupIds.map((gid) =>
    onSnapshot(
      doc(db, 'groups', gid),
      (snap) => {
        if (snap.exists()) {
          groupMap.set(gid, snap.data() as Group)
        } else {
          groupMap.delete(gid)
        }
        emit()
      },
      (err) => {
        console.error(`[Quedamos] Error al suscribirse al grupo ${gid}:`, err)
        onError?.(err)
      }
    )
  )

  return () => {
    for (const u of unsubs) u()
  }
}

export async function createGroup(params: {
  name: string
  emoji: string
  color: string
  createdBy: string
}): Promise<Group> {
  const newGroup = buildGroupObject(params)
  const db = getFirebaseDb()

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'groups', newGroup.id), newGroup)
    await setDoc(doc(db, 'inviteCodes', newGroup.inviteCode), {
      groupId: newGroup.id,
      createdAt: newGroup.createdAt,
    })
    return newGroup
  }

  const next = [...loadLocalGroups(), newGroup]
  saveLocalGroups(next)
  return newGroup
}

export async function updateGroup(
  group: Group,
  updates: { name: string; emoji: string; color: string }
): Promise<Group> {
  const updated: Group = {
    ...group,
    name: updates.name.trim(),
    emoji: updates.emoji.trim() || '✨',
    color: updates.color || group.color,
  }
  const db = getFirebaseDb()

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'groups', updated.id), updated)
    return updated
  }

  const next = loadLocalGroups().map((g) => (g.id === updated.id ? updated : g))
  saveLocalGroups(next)
  return updated
}

export async function deleteGroup(group: Group): Promise<void> {
  const db = getFirebaseDb()

  if (isFirebaseConfigured && db) {
    const plansSnap = await getDocs(collection(db, 'groups', group.id, 'plans'))
    await Promise.all(plansSnap.docs.map((d) => deleteDoc(d.ref)))
    await deleteDoc(doc(db, 'inviteCodes', group.inviteCode)).catch(() => {})
    await deleteDoc(doc(db, 'groups', group.id))
    return
  }

  const next = loadLocalGroups().filter((g) => g.id !== group.id)
  saveLocalGroups(next)
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as T
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        cleaned[k] = stripUndefinedDeep(v)
      }
    }
    return cleaned as T
  }
  return value
}

/**
 * One-time automatic migration executed when Admin logs in:
 * moves any existing root `plans/` documents into the `Faleja` group
 * and records `legacySlugs/{slug}` so old WhatsApp links keep working.
 */
export async function migrateLegacyPlansToFaleja(
  adminEmail: string
): Promise<{ migratedCount: number; group?: Group }> {
  const db = getFirebaseDb()
  if (!isFirebaseConfigured || !db) return { migratedCount: 0 }

  const legacySnap = await getDocs(collection(db, 'plans'))
  if (legacySnap.empty) return { migratedCount: 0 }

  const existingGroupsSnap = await getDocs(collection(db, 'groups'))
  const existingGroups = existingGroupsSnap.docs.map((d) => d.data() as Group)
  let falejaGroup = existingGroups.find(
    (g) => g.name.trim().toLowerCase() === 'faleja'
  )

  if (!falejaGroup) {
    falejaGroup = await createGroup({
      name: 'Faleja',
      emoji: '🎉',
      color: '#154734',
      createdBy: adminEmail,
    })
  }

  let migratedCount = 0
  for (const legacyDoc of legacySnap.docs) {
    const rawPlan = legacyDoc.data() as Plan
    const migratedPlan = stripUndefinedDeep<Plan>({
      ...rawPlan,
      id: rawPlan.id || legacyDoc.id,
      groupId: falejaGroup.id,
    })

    await setDoc(doc(db, 'groups', falejaGroup.id, 'plans', migratedPlan.id), migratedPlan)
    if (migratedPlan.slug) {
      await setDoc(doc(db, 'legacySlugs', migratedPlan.slug), {
        groupId: falejaGroup.id,
        planId: migratedPlan.id,
      })
    }
    await deleteDoc(legacyDoc.ref)
    migratedCount += 1
  }

  return { migratedCount, group: falejaGroup }
}
