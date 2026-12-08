import React, { useState } from 'react'
import { Check, Copy, KeyRound, Lock, MessageCircle, X } from 'lucide-react'
import type { Group } from '../types/plan'
import { buildGroupInviteUrl } from '../utils/urlHash'

interface GroupInviteSheetProps {
  group: Group
  onClose: () => void
}

export const GroupInviteSheet: React.FC<GroupInviteSheetProps> = ({ group, onClose }) => {
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)

  const inviteUrl = buildGroupInviteUrl(group.id)
  const whatsappText = encodeURIComponent(
    `${group.emoji} ¡Únete a nuestro grupo privado «${group.name}» en Quedamos!\n\nAbre este enlace para ver y votar nuestros planes:\n${inviteUrl}\n\n(Código manual: ${group.inviteCode})`
  )
  const whatsappUrl = `https://wa.me/?text=${whatsappText}`

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2200)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(group.inviteCode)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 2200)
    } catch {
      // ignore clipboard errors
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

        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#154734]">
              <Lock className="h-3 w-3" />
              Invitación privada
            </span>
            <h3 className="mt-0.5 font-display text-lg font-extrabold text-[#1A211D]">
              {group.emoji} {group.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F4] text-[#5A665F]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[#5A665F]">
          Comparte este enlace solo con las personas de <strong>{group.name}</strong>. Quien lo abra quedará unido a este grupo sin ver ninguno de tus otros grupos.
        </p>

        {/* Secret URL box */}
        <div className="flex items-center gap-2 rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-2 pl-3.5">
          <span className="flex-1 truncate text-xs font-medium text-[#5A665F]">{inviteUrl}</span>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#154734] px-3 py-2 text-xs font-semibold text-white"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedLink ? 'Copiado' : 'Copiar'}
          </button>
        </div>

        {/* Short manual invite code */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#154734]" />
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7B8780]">
                Código manual
              </p>
              <p className="font-mono text-sm font-bold text-[#1A211D]">{group.inviteCode}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="rounded-xl border border-[#D8E5DE] bg-white px-3 py-1.5 text-xs font-semibold text-[#154734]"
          >
            {copiedCode ? 'Copiado' : 'Copiar código'}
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
          Enviar invitación por WhatsApp
        </a>
      </div>
    </div>
  )
}
