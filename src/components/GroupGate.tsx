import React, { useState } from 'react'
import { ArrowRight, KeyRound, Lock, Shield } from 'lucide-react'

interface GroupGateProps {
  onJoinWithCode: (codeOrLink: string) => Promise<{ ok: boolean; error?: string }>
  onAdminLogin: () => Promise<{ ok: boolean; error?: string }>
  isFirebaseConfigured: boolean
}

export const GroupGate: React.FC<GroupGateProps> = ({
  onJoinWithCode,
  onAdminLogin,
  isFirebaseConfigured,
}) => {
  const [input, setInput] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [adminLoading, setAdminLoading] = useState(false)

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await onJoinWithCode(input)
      if (!res.ok) {
        setError(res.error || 'No encontramos ningún grupo con ese código o enlace.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleAdminClick = async () => {
    if (adminLoading) return
    setAdminLoading(true)
    setError(null)
    try {
      const res = await onAdminLogin()
      if (!res.ok && res.error) {
        setError(res.error)
      }
    } finally {
      setAdminLoading(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center py-8 text-center space-y-5">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#154734] text-2xl font-extrabold text-[#FAF8F4] shadow-md">
        Q
      </div>

      <div className="space-y-1.5 max-w-[320px]">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E3F5EC] px-3 py-1 text-[11px] font-semibold text-[#154734]">
          <Lock className="h-3 w-3" />
          Grupos privados por invitación
        </span>
        <h1 className="font-display text-2xl font-extrabold text-[#1A211D]">
          Entra a tu grupo
        </h1>
        <p className="text-xs leading-relaxed text-[#5A665F]">
          Abre el enlace privado que te enviaron por WhatsApp o pega aquí el código de invitación de tu grupo.
        </p>
      </div>

      <form
        onSubmit={handleJoin}
        className="w-full rounded-3xl border border-[#E6DFD3] bg-white p-4 text-left shadow-sm space-y-3"
      >
        <label className="block text-xs font-semibold text-[#5A665F]">
          Código o enlace de invitación
          <div className="relative mt-1.5">
            <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA59F]" />
            <input
              id="group-code-input"
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                if (error) setError(null)
              }}
              placeholder="Ej: FALEJA-4K8P o enlace completo"
              className="w-full rounded-2xl border border-[#DDD5C7] bg-[#FAF8F4] py-3 pl-10 pr-3.5 text-sm font-semibold text-[#1A211D] placeholder:font-normal placeholder:text-[#9AA59F] outline-none focus:border-[#154734]"
            />
          </div>
        </label>

        {error && (
          <p className="rounded-xl bg-[#FBEAE6] px-3 py-2 text-xs font-medium text-[#A83B22]">
            {error}
          </p>
        )}

        <button
          id="join-group-submit"
          type="submit"
          disabled={!input.trim() || submitting}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#154734] py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#0F3627] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {submitting ? 'Buscando grupo...' : 'Unirme a mi grupo'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <p className="max-w-[300px] text-[11px] leading-relaxed text-[#7B8780]">
        Cada grupo es completamente independiente y nadie puede ver los planes de otros grupos.
      </p>

      {isFirebaseConfigured && (
        <button
          id="admin-gate-login-btn"
          type="button"
          onClick={handleAdminClick}
          disabled={adminLoading}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#5A665F] hover:text-[#1A211D]"
        >
          <Shield className="h-3.5 w-3.5 text-[#154734]" />
          {adminLoading ? 'Conectando con Google...' : 'Soy administrador (entrar con Google)'}
        </button>
      )}
    </div>
  )
}
