import React, { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarCheck2, ChevronRight, MapPin, Plus, Sparkles, Users } from 'lucide-react'
import type { Participant, Plan } from '../types/plan'
import { PLAN_TYPE_META } from '../types/plan'
import { formatShortDate, getBestDays, sortPlansChronologically } from '../utils/dateUtils'

interface PlanListProps {
  plans: Plan[]
  onOpenPlan: (planId: string) => void
  onCreateClick: () => void
}

const AVATAR_SIZE = 24
const NORMAL_STEP = 18 // 24px - 6px (-space-x-1.5)
const TIGHT_STEP = 14 // 24px - 10px (-space-x-2.5)

const AdaptiveAvatarStack: React.FC<{ participants: Participant[] }> = ({ participants }) => {
  const slotRef = useRef<HTMLDivElement | null>(null)
  const [availableWidth, setAvailableWidth] = useState<number>(0)

  useEffect(() => {
    const el = slotRef.current
    if (!el) return
    const update = () => setAvailableWidth(el.clientWidth)
    update()

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const total = participants.length
  const normalWidth = AVATAR_SIZE + Math.max(0, total - 1) * NORMAL_STEP
  const tightWidth = AVATAR_SIZE + Math.max(0, total - 1) * TIGHT_STEP

  let overlapClass = '-space-x-1.5'
  let visibleCount = total

  if (availableWidth > 0) {
    if (normalWidth <= availableWidth) {
      overlapClass = '-space-x-1.5'
      visibleCount = total
    } else if (tightWidth <= availableWidth) {
      overlapClass = '-space-x-2.5'
      visibleCount = total
    } else {
      overlapClass = '-space-x-2.5'
      const maxSlots = Math.max(2, Math.floor((availableWidth - AVATAR_SIZE) / TIGHT_STEP) + 1)
      visibleCount = Math.max(1, Math.min(total - 1, maxSlots - 1))
    }
  }

  const shown = participants.slice(0, visibleCount)
  const hiddenCount = total - visibleCount

  return (
    <div ref={slotRef} className="flex min-w-0 flex-1 justify-end">
      <div className={`flex items-center ${overlapClass}`}>
        {shown.map((p) => (
          <span
            key={p.id}
            title={p.name}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-white text-[9px] font-bold text-white"
            style={{ backgroundColor: p.color }}
          >
            {p.initials}
          </span>
        ))}
        {hiddenCount > 0 && (
          <span
            title={`${hiddenCount} más`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#EFECE5] text-[9px] font-bold text-[#5A665F]"
          >
            +{hiddenCount}
          </span>
        )}
      </div>
    </div>
  )
}

export const PlanList: React.FC<PlanListProps> = ({ plans, onOpenPlan, onCreateClick }) => {
  const sortedPlans = useMemo(() => sortPlansChronologically(plans), [plans])

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-end justify-between px-1">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#154734]">
            Tus quedadas
          </p>
          <h1 className="font-display text-2xl font-extrabold text-[#1A211D]">
            ¿Cuándo quedamos?
          </h1>
        </div>
        <button
          id="new-plan-header-btn"
          type="button"
          onClick={onCreateClick}
          className="inline-flex items-center gap-1 rounded-2xl bg-[#154734] px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#0F3627] active:scale-95 transition-transform"
        >
          <Plus className="h-4 w-4" />
          Nuevo plan
        </button>
      </div>

      {sortedPlans.length === 0 ? (
        <div className="rounded-3xl border border-[#E6DFD3] bg-white p-8 text-center space-y-3">
          <div className="text-3xl">📅</div>
          <h2 className="font-display text-base font-bold text-[#1A211D]">
            Crea tu primer plan en 15 segundos
          </h2>
          <p className="text-xs text-[#5A665F]">
            Elige pádel, cumpleaños o una quedada espontánea y comparte el enlace por WhatsApp.
          </p>
          <button
            type="button"
            onClick={onCreateClick}
            className="rounded-2xl bg-[#154734] px-5 py-3 text-xs font-semibold text-white"
          >
            Crear primer plan
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedPlans.map((plan) => {
            const meta = PLAN_TYPE_META[plan.type]
            const best = getBestDays(plan, 1)[0]

            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => onOpenPlan(plan.id)}
                className="group w-full rounded-3xl border border-[#E6DFD3] bg-white p-4 text-left shadow-[0_2px_10px_rgba(26,33,29,0.03)] transition-all hover:border-[#C5D6CD] active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${meta.badgeBg} ${meta.badgeText}`}
                    >
                      <span>{meta.emoji}</span>
                      {meta.label}
                    </span>
                    {plan.confirmedDate && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#154734] px-2.5 py-1 text-[10px] font-semibold text-white">
                        <CalendarCheck2 className="h-3 w-3" />
                        Fijada
                      </span>
                    )}
                  </div>
                  <ChevronRight className="h-4 w-4 text-[#9AA59F] transition-transform group-hover:translate-x-0.5" />
                </div>

                <h2 className="mt-2.5 font-display text-base font-bold text-[#1A211D]">
                  {plan.title}
                </h2>
                <p className="mt-0.5 line-clamp-2 text-xs text-[#5A665F]">{plan.description}</p>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5A665F]">
                  {plan.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-[#8A958E]" />
                      {plan.location}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3 text-[#8A958E]" />
                    {plan.participants.length}
                    {plan.targetPeople ? ` (meta ${plan.targetPeople})` : ' en el grupo'}
                  </span>
                </div>

                {/* Footer bar: confirmed date or best candidate + adaptive participant initials */}
                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#F2EEE6] pt-3">
                  {plan.confirmedDate ? (
                    <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#154734] capitalize">
                      ✓ {formatShortDate(plan.confirmedDate.date)} · {plan.confirmedDate.time}
                    </span>
                  ) : best ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-[#1B8A5A] capitalize">
                      <Sparkles className="h-3.5 w-3.5" />
                      Gana {formatShortDate(best.dateISO)} ({best.yes.length}
                      {plan.targetPeople ? `/${plan.targetPeople}` : ''})
                    </span>
                  ) : (
                    <span className="shrink-0 whitespace-nowrap text-xs text-[#8A958E]">
                      Sin votos todavía
                    </span>
                  )}

                  <AdaptiveAvatarStack participants={plan.participants} />
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
