import React, { useMemo, useRef, useState } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Flame,
  HelpCircle,
  Paintbrush,
  Sparkles,
  X,
} from 'lucide-react'
import type { AvailabilityStatus, BrushMode, DaySummary, Participant, Plan, TimeSlot } from '../types/plan'
import { TIME_SLOT_LABELS } from '../types/plan'
import {
  formatLongDate,
  formatMonthYear,
  getDaySummary,
  getMonthGrid,
  isWithinRange,
  parseISODate,
  todayISO,
  WEEKDAYS_SHORT_MON,
} from '../utils/dateUtils'

interface AvailabilityCalendarProps {
  plan: Plan
  currentUser: Participant
  onPaintDay: (dateISO: string, status: AvailabilityStatus | null, slot: TimeSlot) => void
  onSelectDateToConfirm: (dateISO: string) => void
}

type CalendarMode = 'paint' | 'heatmap'

export const AvailabilityCalendar: React.FC<AvailabilityCalendarProps> = ({
  plan,
  currentUser,
  onPaintDay,
  onSelectDateToConfirm,
}) => {
  const initialDate = useMemo(() => parseISODate(plan.dateRange.start), [plan.dateRange.start])
  const [viewYear, setViewYear] = useState(initialDate.getFullYear())
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth())
  const [mode, setMode] = useState<CalendarMode>('heatmap')
  const [brush, setBrush] = useState<BrushMode>('yes')
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot>(plan.defaultSlot)
  const [inspectedDay, setInspectedDay] = useState<string | null>(null)

  const isDraggingRef = useRef(false)
  const lastPaintedRef = useRef<string | null>(null)
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null)
  const pointerMovedRef = useRef(false)

  const cells = useMemo(() => getMonthGrid(viewYear, viewMonth), [viewYear, viewMonth])
  const today = todayISO()
  const myVotes = plan.availability[currentUser.id] || {}

  const summariesByDate = useMemo(() => {
    const map: Record<string, DaySummary> = {}
    for (const cell of cells) {
      map[cell.dateISO] = getDaySummary(plan, cell.dateISO)
    }
    return map
  }, [cells, plan])

  const maxYes = useMemo(() => {
    let max = 1
    for (const s of Object.values(summariesByDate)) {
      if (s.yes.length > max) max = s.yes.length
    }
    return max
  }, [summariesByDate])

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

  const applyBrush = (dateISO: string, toggleIfSame: boolean) => {
    if (!isWithinRange(dateISO, plan.dateRange.start, plan.dateRange.end)) return
    if (brush === 'erase') {
      onPaintDay(dateISO, null, selectedSlot)
      return
    }
    const existing = myVotes[dateISO]?.status
    if (toggleIfSame && existing === brush) {
      onPaintDay(dateISO, null, selectedSlot)
    } else {
      onPaintDay(dateISO, brush, selectedSlot)
    }
  }

  const handlePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    dateISO: string,
    inRange: boolean
  ) => {
    if (!inRange) return
    if (mode === 'heatmap') {
      pointerStartRef.current = { x: e.clientX, y: e.clientY }
      pointerMovedRef.current = false
      return
    }
    isDraggingRef.current = true
    lastPaintedRef.current = dateISO
    applyBrush(dateISO, true)
  }

  const handleDayClick = (dateISO: string, inRange: boolean) => {
    if (!inRange || mode !== 'heatmap') return
    if (pointerMovedRef.current) {
      pointerMovedRef.current = false
      return
    }
    setInspectedDay(dateISO)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode === 'heatmap') {
      if (pointerStartRef.current) {
        const dx = e.clientX - pointerStartRef.current.x
        const dy = e.clientY - pointerStartRef.current.y
        if (Math.hypot(dx, dy) > 8) {
          pointerMovedRef.current = true
        }
      }
      return
    }
    if (!isDraggingRef.current) return
    const target = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null
    const cellEl = target?.closest('[data-date]') as HTMLElement | null
    const dateISO = cellEl?.dataset.date
    if (dateISO && dateISO !== lastPaintedRef.current) {
      lastPaintedRef.current = dateISO
      applyBrush(dateISO, false)
    }
  }

  const stopDragging = () => {
    isDraggingRef.current = false
    lastPaintedRef.current = null
    pointerStartRef.current = null
  }

  const handlePointerCancel = () => {
    pointerMovedRef.current = true
    stopDragging()
  }

  const inspectedSummary = inspectedDay ? getDaySummary(plan, inspectedDay) : null

  return (
    <section aria-label="Calendario de disponibilidad" className="space-y-3">
      {/* Mode Switcher: Heatmap vs Paint */}
      <div className="grid grid-cols-2 rounded-2xl bg-[#EFECE5] p-1">
        <button
          id="mode-heatmap-btn"
          type="button"
          onClick={() => setMode('heatmap')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-all ${
            mode === 'heatmap'
              ? 'bg-white text-[#154734] shadow-sm'
              : 'text-[#5A665F] hover:text-[#1A211D]'
          }`}
        >
          <Flame className="h-3.5 w-3.5" />
          Sugerencias del grupo
        </button>
        <button
          id="mode-paint-btn"
          type="button"
          onClick={() => setMode('paint')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition-all ${
            mode === 'paint'
              ? 'bg-white text-[#154734] shadow-sm'
              : 'text-[#5A665F] hover:text-[#1A211D]'
          }`}
        >
          <Paintbrush className="h-3.5 w-3.5" />
          Seleccionar mis días
        </button>
      </div>

      {/* Brush Controls when in Paint mode */}
      {mode === 'paint' ? (
        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7B8780]">
              Toca o desliza sobre los días
            </span>
            <select
              aria-label="Franja horaria"
              value={selectedSlot}
              onChange={(e) => setSelectedSlot(e.target.value as TimeSlot)}
              className="rounded-lg border border-[#E6DFD3] bg-[#FAF8F4] px-2 py-1 text-[11px] font-medium text-[#1A211D] outline-none"
            >
              {(Object.keys(TIME_SLOT_LABELS) as TimeSlot[]).map((slot) => (
                <option key={slot} value={slot}>
                  {TIME_SLOT_LABELS[slot]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <button
              id="brush-yes"
              type="button"
              onClick={() => setBrush('yes')}
              className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition-all ${
                brush === 'yes'
                  ? 'bg-[#1B8A5A] text-white shadow-sm scale-[1.01]'
                  : 'bg-[#E3F5EC] text-[#154734]'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              Puedo
            </button>
            <button
              id="brush-maybe"
              type="button"
              onClick={() => setBrush('maybe')}
              className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition-all ${
                brush === 'maybe'
                  ? 'bg-[#D99326] text-white shadow-sm scale-[1.01]'
                  : 'bg-[#FDF3DF] text-[#9A630E]'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Quizá
            </button>
            <button
              id="brush-no"
              type="button"
              onClick={() => setBrush('no')}
              className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition-all ${
                brush === 'no'
                  ? 'bg-[#D95F43] text-white shadow-sm scale-[1.01]'
                  : 'bg-[#FBEAE6] text-[#A83B22]'
              }`}
            >
              <X className="h-3.5 w-3.5" />
              No
            </button>
            <button
              id="brush-erase"
              type="button"
              onClick={() => setBrush('erase')}
              className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition-all ${
                brush === 'erase'
                  ? 'bg-[#1A211D] text-white shadow-sm scale-[1.01]'
                  : 'bg-[#F2EEE6] text-[#5A665F]'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              Borrar
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E6DFD3] bg-white px-3.5 py-2.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-[#5A665F]">
            <span className="font-medium">Toca un día para ver quién puede y fijar fecha</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-[#5A665F]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FDF3DF] border border-[#E8C589]" />
              Quizá
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D9EFE4]" />
              Pocos
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#52B788]" />
              Casi todos
            </span>
            <span className="inline-flex items-center gap-1 text-[#154734]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#154734]" />
              ¡Completo!
            </span>
          </div>
        </div>
      )}

      {/* Calendar Card */}
      <div
        className="rounded-3xl border border-[#E6DFD3] bg-white p-3.5 shadow-[0_2px_12px_rgba(26,33,29,0.04)]"
        onPointerMove={handlePointerMove}
        onPointerUp={stopDragging}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={stopDragging}
      >
        {/* Month Header */}
        <div className="mb-3 flex items-center justify-between px-1">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Mes anterior"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F4] text-[#1A211D] hover:bg-[#EFECE5]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h3 className="font-display text-sm font-bold text-[#1A211D]">
            {formatMonthYear(viewYear, viewMonth)}
          </h3>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Mes siguiente"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F4] text-[#1A211D] hover:bg-[#EFECE5]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Weekday labels */}
        <div className="mb-1.5 grid grid-cols-7 text-center">
          {WEEKDAYS_SHORT_MON.map((wd) => (
            <span key={wd} className="text-[11px] font-semibold text-[#8A958E]">
              {wd}
            </span>
          ))}
        </div>

        {/* Days Grid */}
        <div className={`grid grid-cols-7 gap-1.5 ${mode === 'paint' ? 'paint-grid' : 'touch-pan-y'}`}>
          {cells.map(({ dateISO, inMonth }) => {
            const inRange = isWithinRange(dateISO, plan.dateRange.start, plan.dateRange.end)
            const dayNum = Number(dateISO.slice(-2))
            const myVote = myVotes[dateISO]
            const summary = summariesByDate[dateISO]
            const isConfirmed = plan.confirmedDate?.date === dateISO
            const isToday = dateISO === today

            let cellStyle = 'bg-[#FAF8F4] text-[#1A211D]'
            if (!inRange) {
              cellStyle = 'bg-transparent text-[#C7C2B8]'
            } else if (mode === 'paint') {
              if (myVote?.status === 'yes') {
                cellStyle = 'bg-[#1B8A5A] text-white shadow-sm'
              } else if (myVote?.status === 'maybe') {
                cellStyle = 'bg-[#D99326] text-white shadow-sm'
              } else if (myVote?.status === 'no') {
                cellStyle = 'bg-[#FBEAE6] text-[#B84327] line-through decoration-[#D95F43]/70'
              }
            } else {
              // Heatmap intensity
              const ratio = summary.yes.length / maxYes
              if (summary.yes.length === 0 && summary.maybe.length > 0) {
                cellStyle = 'bg-[#FDF3DF] text-[#9A630E]'
              } else if (summary.yes.length === 0) {
                cellStyle = 'bg-[#FAF8F4] text-[#7B8780]'
              } else if (summary.meetsTarget && plan.targetPeople) {
                cellStyle = 'bg-[#154734] text-white shadow-sm'
              } else if (ratio >= 0.75) {
                cellStyle = 'bg-[#1B8A5A] text-white'
              } else if (ratio >= 0.4) {
                cellStyle = 'bg-[#8BD3B2] text-[#103828]'
              } else {
                cellStyle = 'bg-[#D9EFE4] text-[#154734]'
              }
            }

            return (
              <button
                key={dateISO}
                type="button"
                data-date={dateISO}
                disabled={!inRange}
                onPointerDown={(e) => handlePointerDown(e, dateISO, inRange)}
                onClick={() => handleDayClick(dateISO, inRange)}
                className={`relative flex h-12 flex-col items-center justify-center rounded-2xl text-xs font-semibold transition-transform active:scale-95 ${cellStyle} ${
                  !inMonth && inRange ? 'opacity-70' : ''
                } ${isConfirmed ? 'ring-2 ring-[#D95F43] ring-offset-1' : ''} ${
                  isToday && inRange ? 'font-extrabold' : ''
                }`}
              >
                <span className="leading-none">{dayNum}</span>

                {inRange && (
                  <div className="mt-1 flex items-center gap-0.5">
                    {mode === 'heatmap' ? (
                      summary.yes.length > 0 ? (
                        <span className="text-[10px] font-bold leading-none opacity-95">
                          {summary.yes.length}
                          {plan.targetPeople ? `/${plan.targetPeople}` : ''}
                        </span>
                      ) : summary.maybe.length > 0 ? (
                        <span className="text-[10px] font-semibold leading-none">~{summary.maybe.length}</span>
                      ) : (
                        <span className="h-1 w-1 rounded-full bg-current opacity-20" />
                      )
                    ) : (
                      // Subtle group count indicator while painting
                      summary.yes.length > 0 && (
                        <span
                          className={`text-[9px] font-bold leading-none ${
                            myVote?.status === 'yes' || myVote?.status === 'maybe'
                              ? 'text-white/85'
                              : 'text-[#154734]'
                          }`}
                        >
                          {summary.yes.length}✓
                        </span>
                      )
                    )}
                  </div>
                )}

                {isConfirmed && (
                  <span
                    title="Fecha fijada"
                    className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#D95F43] text-[9px] text-white shadow-sm"
                  >
                    ★
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Day Detail Bottom Sheet (Heatmap inspection) */}
      {inspectedDay && inspectedSummary && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] animate-fade-in"
          onClick={() => setInspectedDay(null)}
        >
          <div
            className="w-full max-w-[460px] rounded-t-3xl bg-white p-5 pb-7 shadow-2xl animate-sheet-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#E0D9CD]" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#154734]">
                  Detalle del día
                </p>
                <h3 className="font-display text-lg font-bold text-[#1A211D]">
                  {formatLongDate(inspectedDay)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectedDay(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F4] text-[#5A665F]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {plan.targetPeople && inspectedSummary.meetsTarget && (
              <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#E3F5EC] px-3.5 py-2.5 text-xs font-semibold text-[#154734]">
                <Sparkles className="h-4 w-4 shrink-0" />
                ¡Objetivo alcanzado! ({inspectedSummary.yes.length}/{plan.targetPeople} personas disponibles)
              </div>
            )}

            <div className="mt-4 space-y-3 text-sm">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#1B8A5A]">
                  Pueden ({inspectedSummary.yes.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {inspectedSummary.yes.length > 0 ? (
                    inspectedSummary.yes.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#E3F5EC] px-2.5 py-1 text-xs font-medium text-[#154734]"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: p.color }}
                        />
                        {p.name}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-[#8A958E]">Nadie ha marcado este día aún.</span>
                  )}
                </div>
              </div>

              {inspectedSummary.maybe.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-[#B87D1E]">
                    Quizá / Depende ({inspectedSummary.maybe.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {inspectedSummary.maybe.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#FDF3DF] px-2.5 py-1 text-xs font-medium text-[#9A630E]"
                      >
                        {p.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {inspectedSummary.no.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-[#B84327]">
                    No pueden ({inspectedSummary.no.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {inspectedSummary.no.map((p) => (
                      <span
                        key={p.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#FBEAE6] px-2.5 py-1 text-xs font-medium text-[#A83B22]"
                      >
                        {p.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onSelectDateToConfirm(inspectedDay)
                  setInspectedDay(null)
                }}
                className="flex-1 rounded-2xl bg-[#154734] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#0F3627]"
              >
                Fijar esta fecha
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
