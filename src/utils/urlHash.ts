export interface ParsedAppHash {
  groupId?: string
  planSlug?: string
}

export function parseUrlHash(rawHash: string): ParsedAppHash {
  const clean = rawHash.replace(/^#/, '').trim()
  if (!clean) return {}

  const params = new URLSearchParams(clean)
  const groupId = params.get('g') || params.get('group') || undefined
  const planSlug = params.get('plan') || undefined

  return { groupId, planSlug }
}

export function buildGroupInviteUrl(groupId: string): string {
  const base = `${window.location.origin}${window.location.pathname}`
  return `${base}#g=${encodeURIComponent(groupId)}`
}

export function buildPlanShareUrl(groupId: string | undefined, planSlug: string): string {
  const base = `${window.location.origin}${window.location.pathname}`
  if (groupId) {
    return `${base}#g=${encodeURIComponent(groupId)}&plan=${encodeURIComponent(planSlug)}`
  }
  return `${base}#plan=${encodeURIComponent(planSlug)}`
}
