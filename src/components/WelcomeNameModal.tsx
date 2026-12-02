import React, { useMemo, useState } from 'react'
import { AlertCircle, ArrowRight, Sparkles } from 'lucide-react'
import {
  getInitials,
  isValidDisplayName,
  pickColorForName,
} from '../services/planStore'

interface WelcomeNameModalProps {
  planTitle?: string
  existingNames: string[]
  onConfirmName: (name: string) => void
}

function normalizeName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export const WelcomeNameModal: React.FC<WelcomeNameModalProps> = ({
  planTitle,
  existingNames,
  onConfirmName,
}) => {
  const [name, setName] = useState('')
  const [touched, setTouched] = useState(false)

  const trimmed = name.trim()
  const isValid = isValidDisplayName(trimmed)

  const duplicateName = useMemo(() => {
    if (!isValid) return null
    const target = normalizeName(trimmed)
    return existingNames.find((n) => normalizeName(n) === target) || null
  }, [existingNames, isValid, trimmed])

  const previewColor = trimmed ? pickColorForName(trimmed) : '#C85014'
  const previewInitials = trimmed ? getInitials(trimmed) : 'Q'

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!isValid) return
    onConfirmName(trimmed)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-name-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A211D]/55 px-4 backdrop-blur-sm animate-fade-in"
    >
      <div className="w-full max-w-[400px] rounded-3xl border border-[#E6DFD3] bg-[#FAF8F4] p-6 shadow-2xl animate-sheet-up space-y-5">
        {/* Header & Live Avatar Preview */}
        <div className="flex flex-col items-center text-center">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl text-lg font-extrabold text-white shadow-md transition-colors duration-200"
            style={{ backgroundColor: previewColor }}
          >
            {previewInitials}
          </div>

          {planTitle ? (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#FFF0E3] px-3 py-1 text-[11px] font-semibold text-[#C85014]">
              <Sparkles className="h-3 w-3" />
              Invitación a «{planTitle}»
            </div>
          ) : (
            <span className="mt-3 inline-flex items-center rounded-full bg-[#FFF0E3] px-3 py-1 text-[11px] font-semibold text-[#C85014]">
              Quedamos · Calendario 2.0
            </span>
          )}

          <h2
            id="welcome-name-title"
            className="mt-2.5 font-display text-xl font-extrabold text-[#1A211D]"
          >
            ¿Cómo te llamas?
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#5A665F]">
            Pon tu nombre o apodo para que el grupo sepa quién eres al marcar tus días. Sin contraseñas ni registro.
          </p>
        </div>

        {/* Name Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <input
              id="welcome-name-input"
              type="text"
              autoFocus
              autoComplete="given-name"
              maxLength={28}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                if (!touched) setTouched(true)
              }}
              placeholder="Ej: Miquel, Lucía, Carlos..."
              className="w-full rounded-2xl border border-[#DDD5C7] bg-white px-4 py-3.5 text-base font-semibold text-[#1A211D] placeholder:font-normal placeholder:text-[#9AA59F] outline-none focus:border-[#C85014] focus:ring-2 focus:ring-[#C85014]/15"
            />

            {touched && !isValid && (
              <p className="mt-1.5 text-[11px] font-medium text-[#C93446]">
                Escribe un nombre real o apodo (mínimo 2 letras, distinto de «Tú»).
              </p>
            )}

            {duplicateName && (
              <div className="mt-2 flex items-start gap-2 rounded-xl border border-[#F2D59B] bg-[#FDF3DF] px-3 py-2 text-[11px] text-[#8A570A]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Ya hay alguien llamado <strong>{duplicateName}</strong> en este plan. Puedes añadir tu inicial (ej. <em>{duplicateName} M.</em>) para distinguiros.
                </span>
              </div>
            )}
          </div>

          <button
            id="welcome-name-submit"
            type="submit"
            disabled={!isValid}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#C85014] py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#A63E0C] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {planTitle ? 'Entrar al plan' : 'Empezar'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  )
}
