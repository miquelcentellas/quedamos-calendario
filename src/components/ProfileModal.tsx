import React, { useState } from 'react'
import {
  Bell,
  Check,
  Cloud,
  CloudOff,
  KeyRound,
  LogOut,
  Shield,
  User,
  X,
} from 'lucide-react'
import type { Group, Participant } from '../types/plan'
import { isFirebaseConfigured } from '../services/firebase'
import { isValidDisplayName } from '../services/planStore'

interface ProfileModalProps {
  currentUser: Participant
  demoParticipants: Participant[]
  groups: Group[]
  isAdmin: boolean
  adminEmail: string | null
  onUpdateName: (name: string) => Promise<void>
  onSwitchUser: (user: Participant) => void
  onResetDemoPlans: () => void
  onAdminLogin: () => Promise<{ ok: boolean; error?: string }>
  onAdminLogout: () => Promise<void>
  onJoinGroupWithCode: (codeOrLink: string) => Promise<{ ok: boolean; error?: string }>
  onLeaveGroup: (groupId: string) => void
  onClose: () => void
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  currentUser,
  demoParticipants,
  groups,
  isAdmin,
  adminEmail,
  onUpdateName,
  onSwitchUser,
  onResetDemoPlans,
  onAdminLogin,
  onAdminLogout,
  onJoinGroupWithCode,
  onLeaveGroup,
  onClose,
}) => {
  const [name, setName] = useState(currentUser.name)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [joinCode, setJoinCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [joinFeedback, setJoinFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const [adminBusy, setAdminBusy] = useState(false)
  const [adminError, setAdminError] = useState<string | null>(null)
  const [notifStatus, setNotifStatus] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  )

  const nameIsValid = isValidDisplayName(name)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nameIsValid || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      await onUpdateName(name.trim())
      onClose()
    } catch {
      setSaveError('No se pudo actualizar tu nombre en la nube. Inténtalo de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!joinCode.trim() || joining) return
    setJoining(true)
    setJoinFeedback(null)
    try {
      const res = await onJoinGroupWithCode(joinCode)
      if (res.ok) {
        setJoinCode('')
        setJoinFeedback({ ok: true, text: '¡Te has unido al grupo!' })
      } else {
        setJoinFeedback({
          ok: false,
          text: res.error || 'No encontramos ningún grupo con ese código.',
        })
      }
    } finally {
      setJoining(false)
    }
  }

  const handleAdminSignIn = async () => {
    if (adminBusy) return
    setAdminBusy(true)
    setAdminError(null)
    try {
      const res = await onAdminLogin()
      if (!res.ok && res.error) {
        setAdminError(res.error)
      }
    } finally {
      setAdminBusy(false)
    }
  }

  const handleAdminSignOut = async () => {
    if (adminBusy) return
    setAdminBusy(true)
    setAdminError(null)
    try {
      await onAdminLogout()
    } finally {
      setAdminBusy(false)
    }
  }

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setNotifStatus('unsupported')
      return
    }
    const perm = await Notification.requestPermission()
    setNotifStatus(perm)
    if (perm === 'granted') {
      new Notification('Quedamos · Notificaciones activadas', {
        body: 'Te avisaremos cuando el grupo fije una fecha.',
      })
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-[88vh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-7 shadow-2xl animate-sheet-up space-y-5"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[#E0D9CD]" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-[#154734]" />
            <h3 className="font-display text-lg font-bold text-[#1A211D]">Tu perfil y ajustes</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F4] text-[#5A665F]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Name form */}
        <form onSubmit={handleSave} className="space-y-2.5">
          <label className="block text-xs font-semibold text-[#5A665F]">
            Tu nombre o apodo (sin registro obligatorio)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Alex"
              className="flex-1 rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-medium text-[#1A211D] outline-none focus:border-[#154734]"
            />
            <button
              type="submit"
              disabled={!nameIsValid || saving}
              className="inline-flex items-center gap-1 rounded-xl bg-[#154734] px-4 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Check className="h-3.5 w-3.5" />
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
          {saveError && <p className="text-[11px] font-medium text-[#D95F43]">{saveError}</p>}
        </form>

        {/* Join another private group */}
        <div className="rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1A211D]">
            <KeyRound className="h-4 w-4 text-[#154734]" />
            Unirme a otro grupo privado
          </div>
          <form onSubmit={handleJoinSubmit} className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Código o enlace del grupo"
              className="flex-1 rounded-xl border border-[#E6DFD3] bg-white px-3 py-2 text-xs font-medium text-[#1A211D] outline-none focus:border-[#154734]"
            />
            <button
              type="submit"
              disabled={!joinCode.trim() || joining}
              className="rounded-xl bg-[#154734] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-45"
            >
              {joining ? '...' : 'Unirme'}
            </button>
          </form>
          {joinFeedback && (
            <p
              className={`text-[11px] font-medium ${
                joinFeedback.ok ? 'text-[#154734]' : 'text-[#D95F43]'
              }`}
            >
              {joinFeedback.text}
            </p>
          )}

          {!isAdmin && groups.length > 0 && (
            <div className="pt-1.5 border-t border-[#EAE5DC] space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7B8780]">
                Tus grupos en este dispositivo
              </p>
              <div className="space-y-1.5">
                {groups.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between rounded-xl bg-white px-3 py-2 border border-[#EAE5DC]"
                  >
                    <span className="text-xs font-semibold text-[#1A211D]">
                      {g.emoji} {g.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onLeaveGroup(g.id)}
                      className="text-[11px] font-semibold text-[#D95F43] hover:underline"
                    >
                      Salir
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Superuser (Admin) Section */}
        {isFirebaseConfigured && (
          <div className="rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#9A630E]" />
                <div>
                  <p className="text-xs font-bold text-[#1A211D]">Modo administrador</p>
                  <p className="text-[11px] text-[#5A665F]">
                    {isAdmin
                      ? `Sesión activa (${adminEmail})`
                      : 'Solo para crear y gestionar grupos privados'}
                  </p>
                </div>
              </div>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={handleAdminSignOut}
                  disabled={adminBusy}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E6DFD3] bg-white px-3 py-1.5 text-xs font-semibold text-[#5A665F]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Salir
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleAdminSignIn}
                  disabled={adminBusy}
                  className="rounded-xl bg-[#154734] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {adminBusy ? '...' : 'Google'}
                </button>
              )}
            </div>
            {adminError && (
              <p className="text-[11px] font-medium text-[#D95F43]">{adminError}</p>
            )}
          </div>
        )}

        {/* Demo user switcher when testing locally */}
        {!isFirebaseConfigured && demoParticipants.length > 1 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7B8780]">
              Probar como otro amigo del grupo (modo local)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {demoParticipants.map((p) => {
                const active = p.id === currentUser.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSwitchUser(p)
                      onClose()
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? 'bg-[#154734] text-white'
                        : 'bg-[#FAF8F4] text-[#1A211D] border border-[#E6DFD3]'
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
                    {p.name}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Notifications */}
        <div className="flex items-center justify-between rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-3.5">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-[#154734]" />
            <div>
              <p className="text-xs font-bold text-[#1A211D]">Notificaciones push</p>
              <p className="text-[11px] text-[#5A665F]">
                {notifStatus === 'granted'
                  ? 'Activadas en este navegador'
                  : notifStatus === 'denied'
                    ? 'Bloqueadas en ajustes del navegador'
                    : 'Recibe avisos cuando se fije fecha'}
              </p>
            </div>
          </div>
          {notifStatus !== 'granted' && notifStatus !== 'unsupported' && (
            <button
              type="button"
              onClick={handleRequestNotifications}
              className="rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-[#154734] border border-[#D8E5DE]"
            >
              Activar
            </button>
          )}
        </div>

        {/* Firebase Sync Status */}
        <div className="rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-3.5 space-y-2.5">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#1A211D]">
              {isFirebaseConfigured ? (
                <>
                  <Cloud className="h-4 w-4 text-[#1B8A5A]" />
                  Sincronización Firebase activa
                </>
              ) : (
                <>
                  <CloudOff className="h-4 w-4 text-[#D99326]" />
                  Modo local (listo para conectar Firebase)
                </>
              )}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#5A665F]">
              {isFirebaseConfigured
                ? 'Los cambios se sincronizan en tiempo real solo dentro de cada grupo privado.'
                : 'Ahora mismo guardamos todo en este dispositivo para probar al instante.'}
            </p>
          </div>
          {!isFirebaseConfigured && (
            <button
              type="button"
              onClick={() => {
                onResetDemoPlans()
                onClose()
              }}
              className="w-full rounded-xl border border-[#D8E5DE] bg-white py-2 text-xs font-semibold text-[#154734] hover:bg-[#E3F5EC]/50"
            >
              Restaurar planes de ejemplo
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
