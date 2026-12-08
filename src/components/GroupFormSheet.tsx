import React, { useState } from 'react'
import { Shield, Trash2, X } from 'lucide-react'
import type { Group } from '../types/plan'
import { GROUP_COLOR_OPTIONS } from '../types/plan'

interface GroupFormSheetProps {
  initialGroup?: Group
  onClose: () => void
  onSubmit: (values: { name: string; emoji: string; color: string }) => Promise<void>
  onDelete?: (group: Group) => Promise<void>
}

const QUICK_EMOJIS = ['🎉', '❤️', '🏙️', '🌴', '🎾', '🍻', '✈️', '🏡']

export const GroupFormSheet: React.FC<GroupFormSheetProps> = ({
  initialGroup,
  onClose,
  onSubmit,
  onDelete,
}) => {
  const isEditing = Boolean(initialGroup)
  const [name, setName] = useState(initialGroup?.name || '')
  const [emoji, setEmoji] = useState(initialGroup?.emoji || '🎉')
  const [color, setColor] = useState(initialGroup?.color || GROUP_COLOR_OPTIONS[0].value)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || saving) return
    setSaving(true)
    setError(null)
    try {
      await onSubmit({
        name: name.trim(),
        emoji: emoji.trim() || '✨',
        color,
      })
    } catch {
      setError('No se pudo guardar el grupo. Comprueba tus permisos de administrador.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!initialGroup || !onDelete || saving) return
    setSaving(true)
    setError(null)
    try {
      await onDelete(initialGroup)
    } catch {
      setError('No se pudo eliminar el grupo.')
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-[88vh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-7 shadow-2xl animate-sheet-up space-y-4"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[#E0D9CD]" />

        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#9A630E]">
              <Shield className="h-3 w-3" />
              Solo Superusuario
            </span>
            <h3 className="mt-0.5 font-display text-lg font-extrabold text-[#1A211D]">
              {isEditing ? `Editar «${initialGroup?.name}»` : 'Crear grupo privado'}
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

        <div className="space-y-3">
          <label className="block text-xs font-semibold text-[#5A665F]">
            Nombre del grupo
            <input
              type="text"
              required
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Pareja, Barcelona, Faleja..."
              className="mt-1 w-full rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-semibold text-[#1A211D] outline-none focus:border-[#154734]"
            />
          </label>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5A665F]">Icono / emoji</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setEmoji(em)}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl text-base transition-all ${
                    emoji === em
                      ? 'bg-[#E3F5EC] ring-2 ring-[#154734]'
                      : 'bg-[#FAF8F4] border border-[#E6DFD3]'
                  }`}
                >
                  {em}
                </button>
              ))}
              <input
                type="text"
                maxLength={4}
                aria-label="Emoji personalizado"
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                className="h-9 w-12 rounded-xl border border-[#E6DFD3] bg-[#FAF8F4] text-center text-base outline-none focus:border-[#154734]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#5A665F]">
              Color en Agenda general
            </span>
            <div className="flex flex-wrap gap-2">
              {GROUP_COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.label}
                  onClick={() => setColor(opt.value)}
                  className={`h-8 w-8 rounded-full transition-transform ${
                    color === opt.value ? 'scale-110 ring-2 ring-[#1A211D] ring-offset-2' : ''
                  }`}
                  style={{ backgroundColor: opt.value }}
                />
              ))}
            </div>
          </div>

          {!isEditing && (
            <p className="rounded-2xl bg-[#FAF8F4] p-3 text-xs leading-relaxed text-[#5A665F]">
              Se generará un <strong>enlace secreto único</strong> invisible para el resto de grupos. Solo quien reciba ese enlace o su código podrá entrar.
            </p>
          )}

          {error && (
            <p className="rounded-xl bg-[#FBEAE6] px-3 py-2 text-xs font-medium text-[#A83B22]">
              {error}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={!name.trim() || saving}
          className="w-full rounded-2xl bg-[#154734] py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#0F3627] disabled:opacity-45"
        >
          {saving
            ? 'Guardando...'
            : isEditing
              ? 'Guardar cambios'
              : 'Crear grupo y generar enlace'}
        </button>

        {isEditing && initialGroup && onDelete && (
          <div className="border-t border-[#F2EEE6] pt-3">
            {confirmDelete ? (
              <div className="space-y-2 rounded-2xl border border-[#F3C9BE] bg-[#FBEAE6] p-3">
                <p className="text-xs font-semibold text-[#A83B22]">
                  ¿Seguro? Se borrará «{initialGroup.name}» junto con todos sus planes y votos.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="flex-1 rounded-xl bg-white py-2 text-xs font-semibold text-[#5A665F]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={saving}
                    className="flex-1 rounded-xl bg-[#D95F43] py-2 text-xs font-semibold text-white"
                  >
                    Sí, eliminar grupo
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-[#D95F43] hover:bg-[#FBEAE6]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Eliminar este grupo
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  )
}
