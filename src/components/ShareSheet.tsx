import React, { useState } from 'react'
import { Check, Copy, Download, MessageCircle, Smartphone, X } from 'lucide-react'
import type { Plan } from '../types/plan'
import { PLAN_TYPE_META } from '../types/plan'
import { formatShortDate, getBestDays } from '../utils/dateUtils'
import { buildPlanShareUrl } from '../utils/urlHash'

interface ShareSheetProps {
  plan: Plan
  canInstallPwa: boolean
  onInstallPwa: () => void
  onClose: () => void
}

export const ShareSheet: React.FC<ShareSheetProps> = ({
  plan,
  canInstallPwa,
  onInstallPwa,
  onClose,
}) => {
  const [copied, setCopied] = useState(false)
  const shareUrl = buildPlanShareUrl(plan.groupId, plan.slug)
  const meta = PLAN_TYPE_META[plan.type]
  const best = getBestDays(plan, 1)[0]

  const whatsappText = plan.confirmedDate
    ? `${meta.emoji} *${plan.title}*\n¡Fecha fijada! Quedamos el *${formatShortDate(plan.confirmedDate.date)}* a las *${plan.confirmedDate.time}*.\nConfirma asistencia aquí: ${shareUrl}`
    : `${meta.emoji} *${plan.title}*\nMarca qué días puedes quedar en 10 segundos${
        best ? ` (de momento gana el ${formatShortDate(best.dateISO)})` : ''
      }:\n${shareUrl}`

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] rounded-t-3xl bg-white p-5 pb-7 shadow-2xl animate-sheet-up space-y-4"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[#E0D9CD]" />
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#154734]">
              Invitar al grupo
            </p>
            <h3 className="font-display text-lg font-bold text-[#1A211D]">{plan.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F4] text-[#5A665F]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Shareable link box */}
        <div className="flex items-center gap-2 rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-2 pl-3.5">
          <span className="flex-1 truncate text-xs font-medium text-[#5A665F]">{shareUrl}</span>
          <button
            id="copy-link-btn"
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#154734] px-3 py-2 text-xs font-semibold text-white"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>

        {/* WhatsApp CTA */}
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1F8A5B] py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#18724B]"
        >
          <MessageCircle className="h-4 w-4" />
          Enviar por WhatsApp
        </a>

        {/* PWA Installation block */}
        <div className="rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1A211D]">
            <Smartphone className="h-4 w-4 text-[#154734]" />
            Instalar como app en el móvil (PWA)
          </div>
          <p className="text-xs leading-relaxed text-[#5A665F]">
            Quien abra este enlace puede instalar <strong>Quedamos</strong> sin pasar por tiendas:
          </p>
          <ul className="space-y-1 text-[11px] text-[#5A665F]">
            <li>
              <strong>iPhone (Safari):</strong> pulsa <em>Compartir</em> → <em>Añadir a pantalla de inicio</em>.
            </li>
            <li>
              <strong>Android (Chrome):</strong> pulsa <em>Menú (⋮)</em> → <em>Instalar aplicación</em>.
            </li>
          </ul>
          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#154734] py-2.5 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Instalar ahora en este dispositivo
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
