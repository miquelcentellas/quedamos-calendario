import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  Check,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  Shield,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react'
import type { User as FirebaseUser } from 'firebase/auth'
import type {
  AvailabilityStatus,
  ConfirmedDate,
  Group,
  Participant,
  Plan,
  TimeSlot,
} from './types/plan'
import { PLAN_TYPE_META } from './types/plan'
import {
  ADMIN_EMAIL,
  isFirebaseConfigured,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeToAdminAuth,
} from './services/firebase'
import {
  addSavedGroupId,
  createGroup,
  deleteGroup,
  fetchGroupById,
  loadActiveGroupId,
  loadSavedGroupIds,
  migrateLegacyPlansToFaleja,
  removeSavedGroupId,
  resolveInviteInput,
  resolveLegacyPlanSlug,
  saveActiveGroupId,
  subscribeToMyGroups,
  updateGroup,
} from './services/groupStore'
import {
  createNewPlanObject,
  getInitials,
  loadCurrentUser,
  needsUserOnboarding,
  persistPlan,
  pickColorForName,
  refreshGroupPlansFromServer,
  removeParticipantFromPlan,
  removePlan,
  resetLocalDemoPlans,
  saveCurrentUser,
  setPlanConfirmedDate,
  subscribeToGroupPlans,
  syncParticipantProfile,
  updateParticipantVote,
  updatePlanRsvp,
} from './services/planStore'
import { checkForAppUpdate } from './utils/appUpdate'
import { parseUrlHash } from './utils/urlHash'
import { GlobalAgenda } from './components/GlobalAgenda'
import { PlanList } from './components/PlanList'
import { GroupGate } from './components/GroupGate'
import { GroupFormSheet } from './components/GroupFormSheet'
import { GroupInviteSheet } from './components/GroupInviteSheet'
import { AvailabilityCalendar } from './components/AvailabilityCalendar'
import { BestDaysPanel } from './components/BestDaysPanel'
import { CreatePlanSheet, type PlanFormValues } from './components/CreatePlanSheet'
import { ShareSheet } from './components/ShareSheet'
import { ProfileModal } from './components/ProfileModal'
import { WelcomeNameModal } from './components/WelcomeNameModal'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type HomeTab = 'agenda' | 'plans'

export function App() {
  const [currentUser, setCurrentUser] = useState<Participant>(() => loadCurrentUser())
  const [adminUser, setAdminUser] = useState<FirebaseUser | null>(null)
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false)
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured)

  const [savedGroupIds, setSavedGroupIds] = useState<string[]>(() => loadSavedGroupIds())
  const [groups, setGroups] = useState<Group[]>([])
  const [groupsLoaded, setGroupsLoaded] = useState(!isFirebaseConfigured)
  const [activeGroupId, setActiveGroupId] = useState<string | null>(() => loadActiveGroupId())

  const [homeTab, setHomeTab] = useState<HomeTab>('agenda')
  const [plans, setPlans] = useState<Plan[]>([])
  const [activePlanId, setActivePlanId] = useState<string | null>(null)

  const [showCreate, setShowCreate] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [showParticipants, setShowParticipants] = useState(false)
  const [confirmRemoveParticipantId, setConfirmRemoveParticipantId] = useState<string | null>(null)

  const [showCreateGroup, setShowCreateGroup] = useState(false)
  const [editingGroup, setEditingGroup] = useState<Group | null>(null)
  const [invitingGroup, setInvitingGroup] = useState<Group | null>(null)

  const [pendingConfirmDate, setPendingConfirmDate] = useState<string | null>(null)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null)

  const pendingPlanSlugRef = useRef<string | null>(null)
  const migrationAttemptedRef = useRef(false)

  // In local offline demo mode (no Firebase env), treat the developer as Admin so all UI can be tested
  const isAdmin = isFirebaseConfigured ? isFirebaseAdmin : true

  // 1. Subscribe to Admin Google Auth
  useEffect(() => {
    const unsubscribe = subscribeToAdminAuth((user, admin) => {
      setAdminUser(user)
      setIsFirebaseAdmin(admin)
      setAuthReady(true)
    })
    return () => unsubscribe()
  }, [])

  // 2. One-time automatic migration of legacy root `plans/` into `Faleja` when Admin logs in
  useEffect(() => {
    if (!isFirebaseConfigured || !isFirebaseAdmin || migrationAttemptedRef.current) return
    migrationAttemptedRef.current = true
    void migrateLegacyPlansToFaleja(adminUser?.email || ADMIN_EMAIL)
      .then((res) => {
        if (res.migratedCount > 0 && res.group) {
          setActiveGroupId(res.group.id)
          saveActiveGroupId(res.group.id)
          setNoticeBanner(
            `Migrados ${res.migratedCount} ${
              res.migratedCount === 1 ? 'plan anterior' : 'planes anteriores'
            } al grupo privado «${res.group.name}».`
          )
        }
      })
      .catch((err) => {
        console.error('[Quedamos] Error en migración inicial a Faleja:', err)
      })
  }, [isFirebaseAdmin, adminUser?.email])

  // 3. Resolve URL hash deep-links (#g=..., #g=...&plan=..., or legacy #plan=...)
  useEffect(() => {
    const processHash = async () => {
      const { groupId, planSlug } = parseUrlHash(window.location.hash)
      if (!groupId && !planSlug) return

      if (groupId) {
        const found = await fetchGroupById(groupId)
        if (found) {
          const nextIds = addSavedGroupId(found.id)
          setSavedGroupIds(nextIds)
          setActiveGroupId(found.id)
          saveActiveGroupId(found.id)
          if (planSlug) {
            pendingPlanSlugRef.current = planSlug
          }
        }
        return
      }

      if (planSlug) {
        // Backwards compatibility for old WhatsApp links (#plan=<slug>)
        pendingPlanSlugRef.current = planSlug
        const resolved = await resolveLegacyPlanSlug(planSlug)
        if (resolved) {
          const nextIds = addSavedGroupId(resolved.groupId)
          setSavedGroupIds(nextIds)
          setActiveGroupId(resolved.groupId)
          saveActiveGroupId(resolved.groupId)
          try {
            window.history.replaceState(
              null,
              '',
              `#g=${encodeURIComponent(resolved.groupId)}&plan=${encodeURIComponent(planSlug)}`
            )
          } catch {
            // ignore in sandboxed iframe
          }
        }
      }
    }

    void processHash()
    const onHashChange = () => {
      void processHash()
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // 4. Subscribe to the user's private groups (or all groups for Admin)
  const savedGroupIdsKey = savedGroupIds.join(',')
  useEffect(() => {
    if (!authReady) return
    const ids = savedGroupIdsKey ? savedGroupIdsKey.split(',') : []
    const unsubscribe = subscribeToMyGroups(
      isAdmin,
      ids,
      (loadedGroups) => {
        setSyncError(null)
        setGroups(loadedGroups)
        setGroupsLoaded(true)
      },
      () => {
        setGroupsLoaded(true)
        setSyncError(
          'No se pudieron cargar tus grupos. Comprueba tu conexión o las reglas de Firestore.'
        )
      }
    )
    return () => unsubscribe()
  }, [authReady, isAdmin, savedGroupIdsKey])

  // Keep activeGroupId pointing to a valid group
  const activeGroup = useMemo(() => {
    if (groups.length === 0) return null
    return groups.find((g) => g.id === activeGroupId) || groups[0]
  }, [groups, activeGroupId])

  const visibleGroupIds = useMemo(() => groups.map((g) => g.id), [groups])
  const visibleGroupIdsKey = visibleGroupIds.join(',')

  // 5. Subscribe to plans only within the user's visible groups
  useEffect(() => {
    if (!groupsLoaded) return
    const ids = visibleGroupIdsKey ? visibleGroupIdsKey.split(',') : []
    const unsubscribe = subscribeToGroupPlans(
      ids,
      currentUser,
      (loaded) => {
        setSyncError(null)
        setPlans(loaded)

        const wantedSlug =
          pendingPlanSlugRef.current || parseUrlHash(window.location.hash).planSlug
        if (wantedSlug) {
          const match = loaded.find((p) => p.slug === wantedSlug)
          if (match) {
            setActivePlanId(match.id)
            if (match.groupId) {
              setActiveGroupId(match.groupId)
              saveActiveGroupId(match.groupId)
            }
            pendingPlanSlugRef.current = null
          }
        }
      },
      () => {
        setSyncError(
          'No se pudo sincronizar con Firebase. Comprueba tu conexión o las reglas de Firestore.'
        )
      }
    )
    return () => unsubscribe()
  }, [groupsLoaded, visibleGroupIdsKey, currentUser.id])

  // Listen for native PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const activePlan = useMemo(
    () => plans.find((p) => p.id === activePlanId) || null,
    [plans, activePlanId]
  )

  const activePlanGroup = useMemo(() => {
    if (!activePlan?.groupId) return null
    return groups.find((g) => g.id === activePlan.groupId) || null
  }, [activePlan, groups])

  const handleSelectGroup = (groupId: string) => {
    setActiveGroupId(groupId)
    saveActiveGroupId(groupId)
  }

  const handleOpenPlan = (planId: string) => {
    setActivePlanId(planId)
    const found = plans.find((p) => p.id === planId)
    if (found) {
      if (found.groupId) {
        setActiveGroupId(found.groupId)
        saveActiveGroupId(found.groupId)
      }
      try {
        const nextHash = found.groupId
          ? `#g=${encodeURIComponent(found.groupId)}&plan=${encodeURIComponent(found.slug)}`
          : `#plan=${encodeURIComponent(found.slug)}`
        window.history.replaceState(null, '', nextHash)
      } catch {
        // ignore in sandboxed iframe
      }
    }
  }

  const handleBackHome = () => {
    setActivePlanId(null)
    setShowDeleteConfirm(false)
    setShowEdit(false)
    setShowParticipants(false)
    setConfirmRemoveParticipantId(null)
    pendingPlanSlugRef.current = null
    try {
      window.history.replaceState(null, '', window.location.pathname)
    } catch {
      // ignore in sandboxed iframe
    }
  }

  const handleCreatePlan = async (data: PlanFormValues) => {
    if (!activeGroup) return
    const newPlan = createNewPlanObject({
      ...data,
      groupId: activeGroup.id,
      creator: currentUser,
    })
    const next = await persistPlan(newPlan, plans)
    setPlans(next)
    setShowCreate(false)
    handleOpenPlan(newPlan.id)
    setShowShare(true)
  }

  const handleEditPlan = async (data: PlanFormValues) => {
    if (!activePlan) return
    const updated: Plan = {
      ...activePlan,
      title: data.title,
      type: data.type,
      description: data.description,
      location: data.location,
      targetPeople: data.targetPeople,
      defaultSlot: data.defaultSlot,
      dateRange: {
        start: data.startDate,
        end: data.endDate,
      },
    }
    const next = await persistPlan(updated, plans)
    setPlans(next)
    setShowEdit(false)
  }

  const handlePaintDay = async (
    dateISO: string,
    status: AvailabilityStatus | null,
    slot: TimeSlot
  ) => {
    if (!activePlan) return
    const updated = updateParticipantVote(activePlan, currentUser, dateISO, status, slot)
    const next = await persistPlan(updated, plans)
    setPlans(next)
  }

  const handleConfirmDate = async (confirmed: ConfirmedDate | undefined) => {
    if (!activePlan) return
    const updated = setPlanConfirmedDate(activePlan, confirmed)
    const next = await persistPlan(updated, plans)
    setPlans(next)
  }

  const handleRsvp = async (response: 'going' | 'not_going') => {
    if (!activePlan) return
    const updated = updatePlanRsvp(activePlan, currentUser, response)
    const next = await persistPlan(updated, plans)
    setPlans(next)
  }

  const handleDeletePlan = async () => {
    if (!activePlan) return
    const next = await removePlan(activePlan, plans)
    setPlans(next)
    setShowDeleteConfirm(false)
    handleBackHome()
  }

  const handleRemoveParticipant = async (participantId: string) => {
    if (!activePlan) return
    const updated = removeParticipantFromPlan(activePlan, participantId)
    const next = await persistPlan(updated, plans)
    setPlans(next)
    setConfirmRemoveParticipantId(null)
  }

  const handleResetDemoPlans = () => {
    const restored = resetLocalDemoPlans(currentUser)
    setPlans(restored)
    handleBackHome()
  }

  const handleUpdateName = async (newName: string) => {
    const cleanName = newName.trim()
    const updatedUser: Participant = {
      ...currentUser,
      name: cleanName,
      initials: getInitials(cleanName),
      color: pickColorForName(cleanName),
    }
    saveCurrentUser(updatedUser)
    setCurrentUser(updatedUser)

    const updatedPlans = await syncParticipantProfile(updatedUser, plans)
    setPlans(updatedPlans)
  }

  const handleSwitchUser = (user: Participant) => {
    saveCurrentUser(user)
    setCurrentUser(user)
  }

  const handleJoinGroupWithCode = async (
    codeOrLink: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const found = await resolveInviteInput(codeOrLink)
      if (!found) {
        return {
          ok: false,
          error: 'No encontramos ningún grupo con ese código o enlace. Revísalo e inténtalo de nuevo.',
        }
      }
      const nextIds = addSavedGroupId(found.id)
      setSavedGroupIds(nextIds)
      setActiveGroupId(found.id)
      saveActiveGroupId(found.id)
      return { ok: true }
    } catch {
      return {
        ok: false,
        error: 'Error al comprobar el código. Revisa tu conexión a internet.',
      }
    }
  }

  const handleLeaveGroup = (groupId: string) => {
    const nextIds = removeSavedGroupId(groupId)
    setSavedGroupIds(nextIds)
    if (activeGroupId === groupId) {
      const fallback = nextIds[0] || null
      setActiveGroupId(fallback)
      saveActiveGroupId(fallback)
    }
    if (activePlan?.groupId === groupId) {
      handleBackHome()
    }
  }

  const handleCreateGroupSubmit = async (values: {
    name: string
    emoji: string
    color: string
  }) => {
    const created = await createGroup({
      ...values,
      createdBy: adminUser?.email || ADMIN_EMAIL || currentUser.id,
    })
    if (!isFirebaseConfigured) {
      setGroups((prev) => [...prev, created])
    }
    setActiveGroupId(created.id)
    saveActiveGroupId(created.id)
    setShowCreateGroup(false)
    setInvitingGroup(created)
  }

  const handleEditGroupSubmit = async (values: {
    name: string
    emoji: string
    color: string
  }) => {
    if (!editingGroup) return
    const updated = await updateGroup(editingGroup, values)
    if (!isFirebaseConfigured) {
      setGroups((prev) => prev.map((g) => (g.id === updated.id ? updated : g)))
    }
    setEditingGroup(null)
  }

  const handleDeleteGroupSubmit = async (group: Group) => {
    await deleteGroup(group)
    if (!isFirebaseConfigured) {
      setGroups((prev) => prev.filter((g) => g.id !== group.id))
      setPlans((prev) => prev.filter((p) => p.groupId !== group.id))
    }
    if (activeGroupId === group.id) {
      setActiveGroupId(null)
      saveActiveGroupId(null)
    }
    if (activePlan?.groupId === group.id) {
      handleBackHome()
    }
    setEditingGroup(null)
  }

  const handleAdminLogout = async () => {
    await signOutAdmin()
    setShowProfile(false)
  }

  const handleInstallPwa = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  const allKnownParticipants = useMemo(() => {
    const map = new Map<string, Participant>()
    map.set(currentUser.id, currentUser)
    for (const p of plans) {
      for (const member of p.participants) {
        if (!map.has(member.id)) map.set(member.id, member)
      }
    }
    return Array.from(map.values())
  }, [plans, currentUser])

  const hasWorkspaceAccess = groups.length > 0 || isAdmin
  const shouldShowOnboarding = hasWorkspaceAccess && needsUserOnboarding(currentUser)

  // Pull-to-Refresh state & gesture handlers
  const [pullDistance, setPullDistance] = useState(0)
  const [pullStatus, setPullStatus] = useState<'idle' | 'pulling' | 'refreshing' | 'done'>('idle')
  const pullStartYRef = useRef<number | null>(null)
  const pullDistanceRef = useRef(0)

  const PULL_THRESHOLD = 56
  const MAX_PULL = 84

  const isAnyModalOpen =
    showCreate ||
    showEdit ||
    showDeleteConfirm ||
    showShare ||
    showProfile ||
    showParticipants ||
    showCreateGroup ||
    Boolean(editingGroup) ||
    Boolean(invitingGroup) ||
    shouldShowOnboarding

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (pullStatus === 'refreshing' || isAnyModalOpen) return
    if (window.scrollY > 0) return
    const target = e.target as HTMLElement | null
    if (target?.closest('.paint-grid')) return
    pullStartYRef.current = e.touches[0]?.clientY ?? null
    pullDistanceRef.current = 0
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (pullStartYRef.current === null || pullStatus === 'refreshing') return
    if (window.scrollY > 0) {
      pullStartYRef.current = null
      pullDistanceRef.current = 0
      setPullDistance(0)
      setPullStatus('idle')
      return
    }
    const currentY = e.touches[0]?.clientY ?? pullStartYRef.current
    const dy = currentY - pullStartYRef.current
    if (dy > 8) {
      const damped = Math.min(MAX_PULL, dy * 0.45)
      pullDistanceRef.current = damped
      setPullDistance(damped)
      setPullStatus('pulling')
    } else if (pullDistanceRef.current > 0) {
      pullDistanceRef.current = 0
      setPullDistance(0)
      setPullStatus('idle')
    }
  }

  const handleTouchEnd = async () => {
    if (pullStartYRef.current === null || pullStatus === 'refreshing') return
    pullStartYRef.current = null
    const dist = pullDistanceRef.current
    pullDistanceRef.current = 0

    if (dist < PULL_THRESHOLD) {
      setPullDistance(0)
      setPullStatus('idle')
      return
    }

    setPullStatus('refreshing')
    setPullDistance(52)
    try {
      const [freshPlans] = await Promise.all([
        refreshGroupPlansFromServer(visibleGroupIds, currentUser),
        checkForAppUpdate(),
      ])
      setSyncError(null)
      setPlans(freshPlans)
      setPullStatus('done')
      window.setTimeout(() => {
        setPullDistance(0)
        setPullStatus('idle')
      }, 650)
    } catch {
      setSyncError('No se pudo actualizar. Comprueba tu conexión.')
      setPullDistance(0)
      setPullStatus('idle')
    }
  }

  return (
    <div
      className="app-shell"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={() => {
        void handleTouchEnd()
      }}
      onTouchCancel={() => {
        pullStartYRef.current = null
        pullDistanceRef.current = 0
        if (pullStatus !== 'refreshing') {
          setPullDistance(0)
          setPullStatus('idle')
        }
      }}
    >
      {/* Pull-to-Refresh Indicator */}
      <div
        aria-live="polite"
        className={`flex items-center justify-center overflow-hidden bg-[#FAF8F4] ${
          pullStatus === 'pulling' ? '' : 'transition-[height] duration-200 ease-out'
        }`}
        style={{ height: `${pullDistance}px` }}
      >
        <div
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-colors ${
            pullStatus === 'refreshing' || pullStatus === 'done' || pullDistance >= PULL_THRESHOLD
              ? 'border-[#BFE6D3] bg-[#E3F5EC] text-[#154734]'
              : 'border-[#E6DFD3] bg-white text-[#5A665F]'
          }`}
        >
          {pullStatus === 'refreshing' ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              Actualizando...
            </>
          ) : pullStatus === 'done' ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Actualizado
            </>
          ) : pullDistance >= PULL_THRESHOLD ? (
            <>
              <RefreshCw className="h-3.5 w-3.5" />
              Suelta para actualizar
            </>
          ) : (
            <>
              <ArrowDown
                className="h-3.5 w-3.5 transition-transform duration-150"
                style={{
                  transform: `rotate(${Math.min(180, (pullDistance / PULL_THRESHOLD) * 180)}deg)`,
                }}
              />
              Desliza para actualizar
            </>
          )}
        </div>
      </div>

      {/* Sticky Top App Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#EAE5DC] bg-[#FAF8F4]/92 px-4 py-3 backdrop-blur-md">
        {activePlan ? (
          <button
            id="back-home-btn"
            type="button"
            onClick={handleBackHome}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#1A211D] border border-[#E6DFD3]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#154734] text-sm font-extrabold text-[#FAF8F4] shadow-sm">
              Q
            </span>
            <div>
              <span className="font-display text-sm font-extrabold text-[#1A211D] block leading-none">
                Quedamos
              </span>
              <span className="text-[10px] font-medium text-[#7B8780]">
                {groups.length === 1
                  ? `${groups[0].emoji} ${groups[0].name}`
                  : groups.length > 1
                    ? `${groups.length} grupos privados`
                    : 'Calendario 2.0'}
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          {!activePlan && isAdmin && isFirebaseConfigured && (
            <span
              title="Modo Superusuario activo"
              className="inline-flex items-center gap-1 rounded-full border border-[#F2D59B] bg-[#FDF3DF] px-2 py-1 text-[10px] font-bold text-[#9A630E]"
            >
              <Shield className="h-3 w-3" />
              Admin
            </span>
          )}

          {activePlan && (
            <button
              id="open-share-btn"
              type="button"
              onClick={() => setShowShare(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#154734] px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
            >
              <Share2 className="h-3.5 w-3.5" />
              Compartir
            </button>
          )}

          <button
            id="open-profile-btn"
            type="button"
            onClick={() => setShowProfile(true)}
            title="Tu perfil y ajustes"
            className="flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white py-1 pl-1 pr-2.5 text-xs font-semibold text-[#1A211D]"
          >
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
              style={{ backgroundColor: currentUser.color }}
            >
              {currentUser.initials}
            </span>
            <span className="max-w-[72px] truncate">{currentUser.name}</span>
          </button>
        </div>
      </header>

      {/* Top Section Switcher right below main header: Agenda general first, Planes second */}
      {!activePlan && hasWorkspaceAccess && (
        <div className="border-b border-[#EAE5DC] bg-[#FAF8F4] px-4 py-2.5">
          <div className="grid grid-cols-2 rounded-2xl bg-[#EFECE5] p-1">
            <button
              id="top-tab-agenda"
              type="button"
              onClick={() => setHomeTab('agenda')}
              className={`flex items-center justify-center rounded-xl py-2 text-xs font-semibold transition-all ${
                homeTab === 'agenda'
                  ? 'bg-white text-[#154734] shadow-sm'
                  : 'text-[#5A665F] hover:text-[#1A211D]'
              }`}
            >
              Agenda general
            </button>
            <button
              id="top-tab-plans"
              type="button"
              onClick={() => setHomeTab('plans')}
              className={`flex items-center justify-center rounded-xl py-2 text-xs font-semibold transition-all ${
                homeTab === 'plans'
                  ? 'bg-white text-[#154734] shadow-sm'
                  : 'text-[#5A665F] hover:text-[#1A211D]'
              }`}
            >
              Planes
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex flex-1 flex-col px-4 pt-4">
        {syncError && (
          <div className="mb-3 rounded-2xl border border-[#F3C9BE] bg-[#FBEAE6] px-3.5 py-2.5 text-xs font-medium text-[#A83B22]">
            {syncError}
          </div>
        )}

        {noticeBanner && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-[#BFE6D3] bg-[#E3F5EC] px-3.5 py-2.5 text-xs font-medium text-[#154734]">
            <span>{noticeBanner}</span>
            <button
              type="button"
              onClick={() => setNoticeBanner(null)}
              className="shrink-0 font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {!authReady || !groupsLoaded ? (
          <div className="flex flex-1 items-center justify-center py-16 text-xs font-medium text-[#7B8780]">
            Cargando tus grupos...
          </div>
        ) : !hasWorkspaceAccess ? (
          <GroupGate
            onJoinWithCode={handleJoinGroupWithCode}
            onAdminLogin={signInAdminWithGoogle}
            isFirebaseConfigured={isFirebaseConfigured}
          />
        ) : !activePlan ? (
          homeTab === 'agenda' ? (
            <GlobalAgenda
              groups={groups}
              plans={plans}
              isAdmin={isAdmin}
              onOpenPlan={handleOpenPlan}
              onCreateGroupClick={() => setShowCreateGroup(true)}
            />
          ) : (
            <PlanList
              groups={groups}
              activeGroup={activeGroup}
              plans={plans}
              isAdmin={isAdmin}
              onSelectGroup={handleSelectGroup}
              onOpenPlan={handleOpenPlan}
              onCreateClick={() => setShowCreate(true)}
              onCreateGroupClick={() => setShowCreateGroup(true)}
              onEditGroupClick={(g) => setEditingGroup(g)}
              onInviteGroupClick={(g) => setInvitingGroup(g)}
            />
          )
        ) : (
          <div className="space-y-4 pb-16">
            {/* Plan Hero Card */}
            <div className="rounded-3xl border border-[#E6DFD3] bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {activePlanGroup && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
                      style={{ backgroundColor: activePlanGroup.color }}
                    >
                      <span>{activePlanGroup.emoji}</span>
                      {activePlanGroup.name}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      PLAN_TYPE_META[activePlan.type].badgeBg
                    } ${PLAN_TYPE_META[activePlan.type].badgeText}`}
                  >
                    <span>{PLAN_TYPE_META[activePlan.type].emoji}</span>
                    {PLAN_TYPE_META[activePlan.type].label}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    id="edit-plan-btn"
                    type="button"
                    onClick={() => setShowEdit(true)}
                    title="Editar detalles del plan"
                    className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-semibold text-[#154734] border border-[#E6DFD3] hover:bg-[#E3F5EC]"
                  >
                    <Pencil className="h-3 w-3" />
                    Editar
                  </button>
                  <button
                    id="delete-plan-btn"
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    title="Eliminar plan"
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#9AA59F] hover:bg-[#FBEAE6] hover:text-[#D95F43]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <h1 className="mt-2 font-display text-xl font-extrabold text-[#1A211D]">
                {activePlan.title}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#5A665F]">
                {activePlan.description}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#5A665F]">
                {activePlan.location && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F4] px-2.5 py-1">
                    <MapPin className="h-3 w-3 text-[#154734]" />
                    {activePlan.location}
                  </span>
                )}
                {activePlan.targetPeople && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F5EC] px-2.5 py-1 text-[#154734]">
                    Meta: {activePlan.targetPeople} personas
                  </span>
                )}
                <button
                  id="manage-participants-btn"
                  type="button"
                  onClick={() => {
                    setConfirmRemoveParticipantId(null)
                    setShowParticipants(true)
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E6DFD3] bg-[#FAF8F4] px-2.5 py-1 font-semibold text-[#1A211D] hover:bg-[#EFECE5]"
                >
                  <Users className="h-3 w-3 text-[#154734]" />
                  {activePlan.participants.length}{' '}
                  {activePlan.participants.length === 1 ? 'participante' : 'participantes'}
                </button>
              </div>
            </div>

            {/* Interactive Paint & Heatmap Calendar */}
            <AvailabilityCalendar
              plan={activePlan}
              currentUser={currentUser}
              onPaintDay={handlePaintDay}
              onSelectDateToConfirm={(dateISO) => setPendingConfirmDate(dateISO)}
            />

            {/* Best Days, Date Confirmation, RSVP & Calendar Export */}
            <BestDaysPanel
              plan={activePlan}
              currentUser={currentUser}
              pendingConfirmDate={pendingConfirmDate}
              onClearPendingConfirm={() => setPendingConfirmDate(null)}
              onConfirmDate={handleConfirmDate}
              onRsvp={handleRsvp}
            />
          </div>
        )}
      </main>

      {/* Floating Action Button ONLY in Planes tab when a specific group is active */}
      {!activePlan && hasWorkspaceAccess && homeTab === 'plans' && activeGroup && (
        <div className="pointer-events-none fixed bottom-5 left-0 right-0 z-20 mx-auto flex max-w-[460px] justify-end px-4">
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            aria-label={`Crear nuevo plan en ${activeGroup.name}`}
            className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#154734] text-white shadow-[0_10px_25px_rgba(21,71,52,0.35)] hover:bg-[#0F3627] active:scale-95 transition-transform"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>
      )}

      {/* Sheets & Modals */}
      {showCreate && activeGroup && (
        <CreatePlanSheet onClose={() => setShowCreate(false)} onSubmit={handleCreatePlan} />
      )}

      {showEdit && activePlan && (
        <CreatePlanSheet
          initialPlan={activePlan}
          onClose={() => setShowEdit(false)}
          onSubmit={handleEditPlan}
        />
      )}

      {showCreateGroup && isAdmin && (
        <GroupFormSheet
          onClose={() => setShowCreateGroup(false)}
          onSubmit={handleCreateGroupSubmit}
        />
      )}

      {editingGroup && isAdmin && (
        <GroupFormSheet
          initialGroup={editingGroup}
          onClose={() => setEditingGroup(null)}
          onSubmit={handleEditGroupSubmit}
          onDelete={handleDeleteGroupSubmit}
        />
      )}

      {invitingGroup && (
        <GroupInviteSheet group={invitingGroup} onClose={() => setInvitingGroup(null)} />
      )}

      {/* Safe Delete Confirmation Sheet */}
      {showDeleteConfirm && activePlan && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] animate-fade-in"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] rounded-t-3xl bg-white p-5 pb-7 shadow-2xl animate-sheet-up space-y-4"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#E0D9CD]" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D95F43]">
                Confirmar eliminación
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-[#1A211D]">
                ¿Eliminar «{activePlan.title}»?
              </h3>
              <p className="mt-1 text-xs text-[#5A665F]">
                Se borrará el plan junto con las disponibilidades marcadas por el grupo.
              </p>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 rounded-2xl bg-[#F2EEE6] py-3 text-sm font-semibold text-[#5A665F]"
              >
                Cancelar
              </button>
              <button
                id="confirm-delete-plan-btn"
                type="button"
                onClick={handleDeletePlan}
                className="flex-1 rounded-2xl bg-[#D95F43] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#B84327]"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {showShare && activePlan && (
        <ShareSheet
          plan={activePlan}
          canInstallPwa={Boolean(installPrompt)}
          onInstallPwa={handleInstallPwa}
          onClose={() => setShowShare(false)}
        />
      )}

      {showParticipants && activePlan && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] animate-fade-in"
          onClick={() => {
            setShowParticipants(false)
            setConfirmRemoveParticipantId(null)
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[80vh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-7 shadow-2xl animate-sheet-up space-y-4"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#E0D9CD]" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#154734]" />
                <h3 className="font-display text-lg font-bold text-[#1A211D]">
                  Participantes ({activePlan.participants.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowParticipants(false)
                  setConfirmRemoveParticipantId(null)
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F4] text-[#5A665F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-[#5A665F]">
              Puedes quitar entradas duplicadas o antiguos nombres sin configurar (por ejemplo, «Tú») junto con sus votos.
            </p>

            {activePlan.participants.length === 0 ? (
              <p className="rounded-2xl bg-[#FAF8F4] p-3 text-xs text-[#6B7670]">
                Todavía no hay participantes en este plan.
              </p>
            ) : (
              <div className="space-y-2">
                {activePlan.participants.map((member) => {
                  const voteCount = Object.keys(activePlan.availability[member.id] || {}).length
                  const isMe = member.id === currentUser.id
                  const isConfirming = confirmRemoveParticipantId === member.id

                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-[#EAE5DC] bg-[#FAF8F4] px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: member.color }}
                        >
                          {member.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#1A211D]">
                            {member.name}
                            {isMe && (
                              <span className="ml-1.5 rounded-full bg-[#E3F5EC] px-2 py-0.5 text-[10px] font-bold text-[#154734]">
                                Tú
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-[#7B8780]">
                            {voteCount === 0
                              ? 'Sin días marcados'
                              : `${voteCount} ${voteCount === 1 ? 'día marcado' : 'días marcados'}`}
                          </p>
                        </div>
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveParticipantId(null)}
                            className="rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#5A665F] border border-[#E6DFD3]"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveParticipant(member.id)}
                            className="rounded-xl bg-[#D95F43] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#B84327]"
                          >
                            Sí, quitar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveParticipantId(member.id)}
                          title={`Quitar a ${member.name} del plan`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#9AA59F] hover:bg-[#FBEAE6] hover:text-[#D95F43]"
                        >
                          <UserMinus className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {showProfile && !shouldShowOnboarding && (
        <ProfileModal
          currentUser={currentUser}
          demoParticipants={allKnownParticipants}
          groups={groups}
          isAdmin={isAdmin}
          adminEmail={adminUser?.email || null}
          onUpdateName={handleUpdateName}
          onSwitchUser={handleSwitchUser}
          onResetDemoPlans={handleResetDemoPlans}
          onAdminLogin={signInAdminWithGoogle}
          onAdminLogout={handleAdminLogout}
          onJoinGroupWithCode={handleJoinGroupWithCode}
          onLeaveGroup={handleLeaveGroup}
          onClose={() => setShowProfile(false)}
        />
      )}

      {shouldShowOnboarding && (
        <WelcomeNameModal
          planTitle={activePlan?.title}
          existingNames={
            activePlan
              ? activePlan.participants
                  .filter((p) => p.id !== currentUser.id)
                  .map((p) => p.name)
              : []
          }
          onConfirmName={handleUpdateName}
        />
      )}
    </div>
  )
}

export default App
