import React, { useState } from 'react'
import { X } from 'lucide-react'
import type { Plan, PlanType, TimeSlot } from '../types/plan'
import { PLAN_TYPE_META, TIME_SLOT_LABELS } from '../types/plan'
import { addDays, toISODate } from '../utils/dateUtils'

export interface PlanFormValues {
  title: string
  type: PlanType
  description: string
  location?: string
  targetPeople?: number
  defaultSlot: TimeSlot
  startDate: string
  endDate: string
}

interface CreatePlanSheetProps {
  initialPlan?: Plan
  onClose: () => void
  onSubmit: (data: PlanFormValues) => void
}

export const CreatePlanSheet: React.FC<CreatePlanSheetProps> = ({
  initialPlan,
  onClose,
  onSubmit,
}) => {
  const today = new Date()
  const isEditing = Boolean(initialPlan)

  const [type, setType] = useState<PlanType>(initialPlan?.type || 'padel')
  const [title, setTitle] = useState(initialPlan?.title || '')
  const [description, setDescription] = useState(initialPlan?.description || '')
  const [location, setLocation] = useState(initialPlan?.location || '')
  const [targetPeople, setTargetPeople] = useState<string>(
    initialPlan?.targetPeople ? String(initialPlan.targetPeople) : isEditing ? '' : '4'
  )
  const [defaultSlot, setDefaultSlot] = useState<TimeSlot>(initialPlan?.defaultSlot || 'evening')
  const [startDate, setStartDate] = useState(initialPlan?.dateRange.start || toISODate(today))
  const [endDate, setEndDate] = useState(
    initialPlan?.dateRange.end || toISODate(addDays(today, 14))
  )

  const handleSelectType = (nextType: PlanType) => {
    setType(nextType)
    if (!isEditing) {
      const meta = PLAN_TYPE_META[nextType]
      setTargetPeople(meta.defaultTarget ? String(meta.defaultTarget) : '')
      setDefaultSlot(meta.defaultSlot)
      setEndDate(toISODate(addDays(today, meta.defaultDaysAhead)))
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    onSubmit({
      title: title.trim(),
      type,
      description: description.trim() || PLAN_TYPE_META[type].tagline,
      location: location.trim() || undefined,
      targetPeople: targetPeople ? Number(targetPeople) : undefined,
      defaultSlot,
      startDate,
      endDate: endDate >= startDate ? endDate : startDate,
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-[460px] overflow-y-auto rounded-t-3xl bg-white p-5 pb-7 shadow-2xl animate-sheet-up space-y-4"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[#E0D9CD]" />
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#1A211D]">
            {isEditing ? 'Editar plan' : 'Nuevo plan'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F4] text-[#5A665F]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Templates */}
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(PLAN_TYPE_META) as PlanType[]).map((key) => {
            const meta = PLAN_TYPE_META[key]
            const active = type === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectType(key)}
                className={`rounded-2xl border p-3 text-left transition-all ${
                  active
                    ? 'border-[#C85014] bg-[#FFF0E3]/60 shadow-sm'
                    : 'border-[#E6DFD3] bg-[#FAF8F4]'
                }`}
              >
                <div className="text-lg leading-none">{meta.emoji}</div>
                <div className="mt-1.5 text-xs font-bold text-[#1A211D]">{meta.label}</div>
                <div className="mt-0.5 text-[10px] leading-snug text-[#5A665F]">{meta.tagline}</div>
              </button>
            )
          })}
        </div>

        {/* Inputs */}
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5A665F]">
              Nombre del plan *
            </label>
            <input
              id="plan-title-input"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === 'padel'
                  ? 'Ej: Pádel entre semana'
                  : type === 'cumple'
                    ? 'Ej: Cumple de Alex'
                    : 'Ej: Cañas después del curro'
              }
              className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#1A211D] outline-none focus:border-[#C85014]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5A665F]">Desde</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#1A211D] outline-none focus:border-[#C85014]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5A665F]">Hasta</label>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#1A211D] outline-none focus:border-[#C85014]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5A665F]">
                Franja habitual
              </label>
              <select
                value={defaultSlot}
                onChange={(e) => setDefaultSlot(e.target.value as TimeSlot)}
                className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3 py-2.5 text-xs font-medium text-[#1A211D] outline-none focus:border-[#C85014]"
              >
                {(Object.keys(TIME_SLOT_LABELS) as TimeSlot[]).map((slot) => (
                  <option key={slot} value={slot}>
                    {TIME_SLOT_LABELS[slot]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#5A665F]">
                Mínimo personas
              </label>
              <input
                type="number"
                min={2}
                max={50}
                value={targetPeople}
                onChange={(e) => setTargetPeople(e.target.value)}
                placeholder="Sin mínimo"
                className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#1A211D] outline-none focus:border-[#C85014]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5A665F]">
              Lugar (opcional)
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ej: Club Pádel Norte, Casa de Marta..."
              className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#1A211D] outline-none focus:border-[#C85014]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#5A665F]">
              Descripción breve (opcional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalles rápidos para el grupo..."
              className="w-full resize-none rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#1A211D] outline-none focus:border-[#C85014]"
            />
          </div>
        </div>

        <button
          id="submit-create-plan-btn"
          type="submit"
          className="w-full rounded-2xl bg-[#C85014] py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#A63E0C]"
        >
          {isEditing ? 'Guardar cambios' : 'Crear plan y obtener enlace'}
        </button>
      </form>
    </div>
  )
}
