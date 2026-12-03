import React, { useState } from 'react'
import { CalendarCheck2, CalendarPlus, Check, ExternalLink, Sparkles, Trophy, X } from 'lucide-react'
import type { ConfirmedDate, Participant, Plan } from '../types/plan'
import { formatLongDate, formatShortDate, getBestDays } from '../utils/dateUtils'
import { buildGoogleCalendarUrl, downloadICS } from '../utils/ics'

interface BestDaysPanelProps {
  plan: Plan
  currentUser: Participant
  pendingConfirmDate: string | null
  onClearPendingConfirm: () => void
  onConfirmDate: (confirmed: ConfirmedDate | undefined) => void
  onRsvp: (status: 'going' | 'not_going') => void
}

export const BestDaysPanel: React.FC<BestDaysPanelProps> = ({
  plan,
  currentUser,
  pendingConfirmDate,
  onClearPendingConfirm,
  onConfirmDate,
  onRsvp,
}) => {
  const bestDays = getBestDays(plan, 5)
  const [confirmTime, setConfirmTime] = useState('19:30')
  const [confirmNote, setConfirmNote] = useState('')
  const [dateToConfirm, setDateToConfirm] = useState<string | null>(null)

  const activeModalDate = pendingConfirmDate || dateToConfirm

  const handleCloseModal = () => {
    setDateToConfirm(null)
    onClearPendingConfirm()
  }

  const handleSaveConfirm = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeModalDate) return
    onConfirmDate({
      date: activeModalDate,
      time: confirmTime,
      note: confirmNote.trim() || undefined,
    })
    setConfirmNote('')
    handleCloseModal()
  }

  const goingParticipants = plan.participants.filter((p) => plan.rsvps[p.id] === 'going')
  const notGoingParticipants = plan.participants.filter((p) => plan.rsvps[p.id] === 'not_going')
  const myRsvp = plan.rsvps[currentUser.id]

  return (
    <section className="space-y-3">
      {/* Confirmed Date Banner + RSVP + Export */}
      {plan.confirmedDate && (
        <div className="rounded-3xl bg-[#154734] p-4 text-white shadow-md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#D9EFE4]">
                <CalendarCheck2 className="h-3 w-3" />
                Fecha fijada
              </span>
              <h3 className="mt-1.5 font-display text-lg font-bold capitalize">
                {formatLongDate(plan.confirmedDate.date)}
              </h3>
              <p className="text-xs text-white/80">
                Hora: <strong>{plan.confirmedDate.time}</strong>
                {plan.location ? ` · ${plan.location}` : ''}
              </p>
              {plan.confirmedDate.note && (
                <p className="mt-1 text-xs text-white/75">{plan.confirmedDate.note}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onConfirmDate(undefined)}
              className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/80 hover:bg-white/20"
            >
              Cambiar
            </button>
          </div>

          {/* RSVP Controls */}
          <div className="mt-3.5 rounded-2xl bg-white/10 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white/90">
                Asistencia ({goingParticipants.length} confirmados)
              </span>
              {notGoingParticipants.length > 0 && (
                <span className="text-white/65">{notGoingParticipants.length} no pueden</span>
              )}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                id="rsvp-going-btn"
                type="button"
                onClick={() => onRsvp('going')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all ${
                  myRsvp === 'going'
                    ? 'bg-white text-[#154734] shadow-sm'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                Voy seguro
              </button>
              <button
                id="rsvp-not-going-btn"
                type="button"
                onClick={() => onRsvp('not_going')}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all ${
                  myRsvp === 'not_going'
                    ? 'bg-[#D95F43] text-white shadow-sm'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <X className="h-3.5 w-3.5" />
                Al final no puedo
              </button>
            </div>
          </div>

          {/* Export to Calendar */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              id="export-ics-btn"
              type="button"
              onClick={() => downloadICS(plan)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[#FAF8F4] py-2.5 text-xs font-semibold text-[#154734] hover:bg-white"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Apple / .ics
            </button>
            <a
              id="export-gcal-link"
              href={buildGoogleCalendarUrl(plan)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/15 py-2.5 text-xs font-semibold text-white hover:bg-white/25"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Google Calendar
            </a>
          </div>
        </div>
      )}

      {/* Top Candidate Dates Ranking */}
      <div className="rounded-3xl border border-[#E6DFD3] bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#D99326]" />
            <h3 className="font-display text-sm font-bold text-[#1A211D]">Mejores días para quedar</h3>
          </div>
          <span className="text-[11px] font-medium text-[#7B8780]">
            {plan.participants.length} en el grupo
          </span>
        </div>

        {bestDays.length === 0 ? (
          <p className="rounded-2xl bg-[#FAF8F4] p-3 text-xs text-[#6B7670]">
            Aún no hay días marcados. Usa el calendario de arriba para seleccionar cuándo puedes.
          </p>
        ) : (
          <div className="space-y-2">
            {bestDays.map((day, idx) => {
              const isConfirmed = plan.confirmedDate?.date === day.dateISO
              return (
                <div
                  key={day.dateISO}
                  className={`flex items-center justify-between gap-2 rounded-2xl p-3 transition-colors ${
                    idx === 0
                      ? 'bg-[#E3F5EC]/70 border border-[#BFE6D3]'
                      : 'bg-[#FAF8F4] border border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-xs font-bold text-[#154734]">
                        #{idx + 1}
                      </span>
                      <span className="truncate text-sm font-semibold text-[#1A211D] capitalize">
                        {formatShortDate(day.dateISO)}
                      </span>
                      {day.meetsTarget && plan.targetPeople && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#154734] px-2 py-0.5 text-[10px] font-semibold text-white">
                          <Sparkles className="h-2.5 w-2.5" />
                          Completo
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#5A665F]">
                      {day.yes.length} pueden
                      {day.yes.length > 0 ? ` (${day.yes.map((p) => p.name).join(', ')})` : ''}
                      {day.maybe.length > 0
                        ? ` · ${day.maybe.length} quizá (${day.maybe.map((p) => p.name).join(', ')})`
                        : ''}
                      {day.no.length > 0 && (
                        <>
                          {' · '}
                          <span className="font-medium text-[#DC2626]">
                            No: {day.no.map((p) => p.name).join(', ')}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDateToConfirm(day.dateISO)}
                    className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                      isConfirmed
                        ? 'bg-[#D95F43] text-white'
                        : 'bg-white text-[#154734] border border-[#D8E5DE] hover:bg-[#154734] hover:text-white'
                    }`}
                  >
                    {isConfirmed ? 'Fijada' : 'Fijar'}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Confirm Date Modal */}
      {activeModalDate && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] animate-fade-in"
          onClick={handleCloseModal}
        >
          <form
            onSubmit={handleSaveConfirm}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] rounded-t-3xl bg-white p-5 pb-7 shadow-2xl animate-sheet-up space-y-4"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[#E0D9CD]" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#154734]">
                Confirmar fecha definitiva
              </p>
              <h3 className="font-display text-lg font-bold capitalize text-[#1A211D]">
                {formatLongDate(activeModalDate)}
              </h3>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5A665F]">
                  Hora del plan
                </label>
                <input
                  type="time"
                  value={confirmTime}
                  onChange={(e) => setConfirmTime(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium text-[#1A211D] outline-none focus:border-[#154734]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5A665F]">
                  Nota opcional (pista, mesa, punto de encuentro…)
                </label>
                <input
                  type="text"
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  placeholder="Ej: Pista 3 reservada a nombre de Carlos"
                  className="w-full rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#1A211D] outline-none focus:border-[#154734]"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={handleCloseModal}
                className="flex-1 rounded-2xl bg-[#F2EEE6] py-3 text-sm font-semibold text-[#5A665F]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 rounded-2xl bg-[#154734] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#0F3627]"
              >
                Fijar fecha
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
