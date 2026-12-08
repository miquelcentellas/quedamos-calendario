import React, { useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Plus,
  Sparkles,
  X,
} from 'lucide-react'
import type { Group, Plan } from '../types/plan'
import {
  formatLongDate,
  formatMonthYear,
  formatShortDate,
  getBestDays,
  getMonthGrid,
  todayISO,
  WEEKDAYS_SHORT_MON,
} from '../utils/dateUtils'

interface GlobalAgendaProps {
  groups: Group[]
  plans: Plan[]
  isAdmin: boolean
  onOpenPlan: (planId: string) => void
  onCreateGroupClick: () => void
}

interface AgendaEntry {
  plan: Plan
  group: Group | undefined
  dateISO: string
  isConfirmed: boolean
  time?: string
  yesCount: number
  noNames: string[]
}

export const GlobalAgenda: React.FC<GlobalAgendaProps> = ({
  groups,
  plans,
  isAdmin,
  onOpenPlan,
  onCreateGroupClick,
}) => {
  const now = useMemo(() => new Date(), [])
  const [viewYear, setViewYear] = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [filterGroupId, setFilterGroupId] = useState<string>('all')
  const [inspectedDate, setInspectedDate] = useState<string | null>(null)

  const pointerStartRef = useRef<{ x: number; y: number } | null>(null)
  const pointerMovedRef = useRef(false)

  const groupMap = useMemo(() => {
    const m = new Map<string, Group>()
    for (const g of groups) m.set(g.id, g)
    return m
  }, [groups])

  const effectiveFilter =
    filterGroupId === 'all' || groupMap.has(filterGroupId) ? filterGroupId : 'all'

  const filteredPlans = useMemo(() => {
    if (effectiveFilter === 'all') return plans
    return plans.filter((p) => p.groupId === effectiveFilter)
  }, [plans, effectiveFilter])

  const entries = useMemo<AgendaEntry[]>(() => {
    const result: AgendaEntry[] = []
    for (const plan of filteredPlans) {
      const group = plan.groupId ? groupMap.get(plan.groupId) : undefined
      if (plan.confirmedDate) {
        const dayVotes = getBestDays(plan, 30).find(
          (d) => d.dateISO === plan.confirmedDate?.date
        )
        result.push({
          plan,
          group,
          dateISO: plan.confirmedDate.date,
          isConfirmed: true,
          time: plan.confirmedDate.time,
          yesCount: dayVotes?.yes.length ?? Object.values(plan.rsvps).filter((r) => r === 'going').length,
          noNames: dayVotes?.no.map((p) => p.name) ?? [],
        })
      } else {
        const top = getBestDays(plan, 1)[0]
        if (top) {
          result.push({
            plan,
            group,
            dateISO: top.dateISO,
            isConfirmed: false,
            yesCount: top.yes.length,
            noNames: top.no.map((p) => p.name),
          })
        }
      }
    }

    result.sort((a, b) => {
      const dateCmp = a.dateISO.localeCompare(b.dateISO)
      if (dateCmp !== 0) return dateCmp
      if (a.isConfirmed !== b.isConfirmed) return a.isConfirmed ? -1 : 1
      return (a.time || '').localeCompare(b.time || '')
    })

    return result
  }, [filteredPlans, groupMap])

  const entriesByDate = useMemo(() => {
    const map: Record<string, AgendaEntry[]> = {}
    for (const entry of entries) {
      if (!map[entry.dateISO]) map[entry.dateISO] = []
      map[entry.dateISO].push(entry)
    }
    return map
  }, [entries])

  const cells = useMemo(() => getMonthGrid(viewYear, viewMonth), [viewYear, viewMonth])
  const today = todayISO()

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`
  const monthEntries = useMemo(
    () => entries.filter((e) => e.dateISO.startsWith(monthPrefix)),
    [entries, monthPrefix]
  )

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1)
      setViewMonth(11)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1)
      setViewMonth(0)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    pointerStartRef.current = { x: e.clientX, y: e.clientY }
    pointerMovedRef.current = false
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerStartRef.current) return
    const dx = e.clientX - pointerStartRef.current.x
    const dy = e.clientY - pointerStartRef.current.y
    if (Math.hypot(dx, dy) > 8) {
      pointerMovedRef.current = true
    }
  }

  const handleDayClick = (dateISO: string) => {
    if (pointerMovedRef.current) {
      pointerMovedRef.current = false
      return
    }
    setInspectedDate(dateISO)
  }

  const inspectedEntries = inspectedDate ? entriesByDate[inspectedDate] || [] : []

  return (
    <section aria-label="Agenda general" className="space-y-3.5 pb-16">
      <div className="px-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#154734]">
          Calendario unificado
        </p>
        <h1 className="font-display text-2xl font-extrabold text-[#1A211D]">
          Agenda general
        </h1>
      </div>

      {/* Group filter chips (only when user has >1 group or is Admin) */}
      {(groups.length > 1 || isAdmin) && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setFilterGroupId('all')}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
              effectiveFilter === 'all'
                ? 'bg-[#154734] text-white shadow-sm'
                : 'border border-[#E6DFD3] bg-white text-[#5A665F]'
            }`}
          >
            Todos ({groups.length})
          </button>
          {groups.map((g) => {
            const active = effectiveFilter === g.id
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setFilterGroupId(g.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[#154734] text-white shadow-sm'
                    : 'border border-[#E6DFD3] bg-white text-[#1A211D]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? '#FFFFFF' : g.color }}
                />
                <span>{g.emoji}</span>
                {g.name}
              </button>
            )
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={onCreateGroupClick}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-[#154734] bg-[#E3F5EC]/60 px-3 py-1.5 text-xs font-bold text-[#154734]"
            >
              <Plus className="h-3.5 w-3.5" />
              Grupo
            </button>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6DFD3] bg-white px-3.5 py-2.5 text-[11px] font-semibold text-[#5A665F]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#154734]" />
          Fijada
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-[#1B8A5A] bg-white" />
          Top #1 probable
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#A83B22]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#D95F43]" />
          Choque (2+)
        </span>
      </div>

      {/* Monthly Calendar Card */}
      <div
        className="rounded-3xl border border-[#E6DFD3] bg-white p-3.5 shadow-[0_2px_12px_rgba(26,33,29,0.04)]"
        onPointerMove={handlePointerMove}
        onPointerUp={() => {
          pointerStartRef.current = null
        }}
        onPointerCancel={() => {
          pointerMovedRef.current = true
          pointerStartRef.current = null
        }}
      >
        <div className="mb-3 flex items-center justify-between px-1">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Mes anterior"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F4] text-[#1A211D] hover:bg-[#EFECE5]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="font-display text-sm font-bold text-[#1A211D]">
            {formatMonthYear(viewYear, viewMonth)}
          </h2>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Mes siguiente"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F4] text-[#1A211D] hover:bg-[#EFECE5]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-1.5 grid grid-cols-7 text-center">
          {WEEKDAYS_SHORT_MON.map((wd) => (
            <span key={wd} className="text-[11px] font-semibold text-[#8A958E]">
              {wd}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5 touch-pan-y">
          {cells.map(({ dateISO, inMonth }) => {
            const list = entriesByDate[dateISO] || []
            const dayNum = Number(dateISO.slice(-2))
            const isToday = dateISO === today
            const hasConflict = list.length >= 2
            const hasConfirmed = list.some((e) => e.isConfirmed)
            const hasTentative = list.some((e) => !e.isConfirmed)

            let cellStyle = inMonth
              ? 'bg-[#FAF8F4] text-[#5A665F] border-transparent'
              : 'bg-transparent text-[#C7C2B8] border-transparent'

            if (hasConflict) {
              cellStyle =
                'bg-[#FBEAE6] text-[#A83B22] border-[#D95F43] ring-1 ring-[#D95F43]/35 font-bold'
            } else if (hasConfirmed) {
              cellStyle = 'bg-[#E3F5EC] text-[#154734] border-[#154734] font-bold'
            } else if (hasTentative) {
              cellStyle = 'bg-white text-[#1A211D] border-[#1B8A5A] border-dashed font-semibold'
            }

            return (
              <button
                key={dateISO}
                type="button"
                onPointerDown={handlePointerDown}
                onClick={() => handleDayClick(dateISO)}
                className={`relative flex h-12 flex-col items-center justify-center rounded-2xl border text-xs transition-transform active:scale-95 ${cellStyle} ${
                  !inMonth && list.length > 0 ? 'opacity-70' : ''
                } ${isToday ? 'underline decoration-[#154734] underline-offset-2' : ''}`}
              >
                <span className="leading-none">{dayNum}</span>
                <div className="mt-1 flex min-h-[8px] items-center justify-center gap-0.5">
                  {list.slice(0, 3).map((entry) => {
                    const color = entry.group?.color || '#154734'
                    return entry.isConfirmed ? (
                      <span
                        key={entry.plan.id}
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                    ) : (
                      <span
                        key={entry.plan.id}
                        className="h-2 w-2 rounded-full border-[1.5px] bg-white"
                        style={{ borderColor: color }}
                      />
                    )
                  })}
                  {list.length > 3 && (
                    <span className="text-[8px] font-bold leading-none">+{list.length - 3}</span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Month summary list */}
      <div className="rounded-3xl border border-[#E6DFD3] bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#1A211D]">
            Planes en {formatMonthYear(viewYear, viewMonth).toLowerCase()}
          </h3>
          <span className="text-[11px] font-medium text-[#7B8780]">
            {monthEntries.length} {monthEntries.length === 1 ? 'plan' : 'planes'}
          </span>
        </div>

        {monthEntries.length === 0 ? (
          <p className="rounded-2xl bg-[#FAF8F4] p-3 text-xs text-[#6B7670]">
            No hay planes fijados ni con votos para este mes.
          </p>
        ) : (
          <div className="space-y-2">
            {monthEntries.map((entry) => {
              const color = entry.group?.color || '#154734'
              return (
                <button
                  key={entry.plan.id}
                  type="button"
                  onClick={() => setInspectedDate(entry.dateISO)}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl bg-[#FAF8F4] px-3 py-2.5 text-left transition-colors hover:bg-[#EFECE5]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        entry.isConfirmed ? '' : 'border-2 bg-white'
                      }`}
                      style={
                        entry.isConfirmed
                          ? { backgroundColor: color }
                          : { borderColor: color }
                      }
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#1A211D]">
                        {entry.plan.title}
                      </p>
                      <p className="truncate text-[11px] text-[#5A665F]">
                        {entry.group ? `${entry.group.emoji} ${entry.group.name}` : 'Grupo'} ·{' '}
                        <span className="capitalize">{formatShortDate(entry.dateISO)}</span>
                        {entry.isConfirmed && entry.time ? ` · ${entry.time}` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      entry.isConfirmed
                        ? 'bg-[#E3F5EC] text-[#154734]'
                        : 'bg-[#FDF3DF] text-[#9A630E]'
                    }`}
                  >
                    {entry.isConfirmed ? 'Fijada' : 'Top #1'}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Day Summary Bottom Sheet */}
      {inspectedDate && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] animate-fade-in"
          onClick={() => setInspectedDate(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] max-h-[82vh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-7 shadow-2xl animate-sheet-up space-y-4"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#E0D9CD]" />
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#154734]">
                  Agenda del día
                </p>
                <h3 className="mt-0.5 font-display text-lg font-extrabold capitalize text-[#1A211D]">
                  {formatLongDate(inspectedDate)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedDate(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F4] text-[#5A665F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {inspectedEntries.length === 0 ? (
              <p className="rounded-2xl bg-[#FAF8F4] p-3.5 text-xs text-[#5A665F]">
                Día libre: no tienes ningún plan fijado ni candidato Top #1 en esta fecha.
              </p>
            ) : (
              <div className="space-y-3">
                {inspectedEntries.length >= 2 && (
                  <div className="flex items-start gap-2 rounded-2xl border border-[#F3C9BE] bg-[#FBEAE6] px-3.5 py-2.5 text-xs font-semibold text-[#A83B22]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Te coinciden {inspectedEntries.length} planes este día. Revisa cuál confirmar.
                    </span>
                  </div>
                )}

                {inspectedEntries.map((entry) => {
                  const color = entry.group?.color || '#154734'
                  return (
                    <div
                      key={entry.plan.id}
                      className="rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        {entry.group && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white"
                            style={{ backgroundColor: color }}
                          >
                            <span>{entry.group.emoji}</span>
                            {entry.group.name}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                            entry.isConfirmed ? 'text-[#154734]' : 'text-[#9A630E]'
                          }`}
                        >
                          {entry.isConfirmed ? (
                            <>
                              <CalendarCheck2 className="h-3.5 w-3.5" />
                              Fijada{entry.time ? ` · ${entry.time}` : ''}
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-3.5 w-3.5" />
                              Top #1 más probable
                            </>
                          )}
                        </span>
                      </div>

                      <h4 className="font-display text-base font-bold text-[#1A211D]">
                        {entry.plan.title}
                      </h4>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5A665F]">
                        <span>
                          {entry.yesCount} {entry.yesCount === 1 ? 'puede' : 'pueden'}
                          {entry.noNames.length > 0 && (
                            <>
                              {' · '}
                              <span className="font-medium text-[#DC2626]">
                                No: {entry.noNames.join(', ')}
                              </span>
                            </>
                          )}
                        </span>
                        {entry.plan.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-[#8A958E]" />
                            {entry.plan.location}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setInspectedDate(null)
                          onOpenPlan(entry.plan.id)
                        }}
                        className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#154734] py-2.5 text-xs font-semibold text-white hover:bg-[#0F3627]"
                      >
                        Abrir plan completo
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
