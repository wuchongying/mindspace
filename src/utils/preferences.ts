/** Phase 6 UI preferences + editor drafts.
 *
 *  Preferences live in ONE dedicated localStorage key. They are deliberately
 *  separate from every business key: resetting "default interface settings"
 *  can therefore never touch tasks / projects / notes / ideas / images. */

import { DRAFT_PREFIX } from '@/config/settings'

export const PREFERENCES_STORAGE_KEY = 'mindspace.preferences.v1'
const PREFERENCES_VERSION = 1

export interface UiPreferences {
  /** Disables non-essential transitions via a body class. */
  reduceMotion: boolean
  /** Darkens secondary text tokens for readability; no layout change. */
  highContrast: boolean
}

export interface Preferences {
  version: number
  appName: string
  /** ISO timestamp of the last successful export, or null. */
  lastBackupAt: string | null
  /** ISO timestamp of the last successful restore, or null. */
  lastRestoreAt: string | null
  ui: UiPreferences
}

export const DEFAULT_UI_PREFERENCES: UiPreferences = {
  reduceMotion: false,
  highContrast: false,
}

export function defaultPreferences(): Preferences {
  return {
    version: PREFERENCES_VERSION,
    appName: 'MINDSPACE',
    lastBackupAt: null,
    lastRestoreAt: null,
    ui: { ...DEFAULT_UI_PREFERENCES },
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function timestampOrNull(value: unknown): string | null {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) return null
  return value
}

/** Defensive hydration: a damaged preferences payload must never break boot. */
export function loadPreferences(): Preferences {
  const base = defaultPreferences()
  let raw: string | null
  try {
    raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY)
  } catch {
    return base
  }
  if (!raw) return base
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return base
    const ui = isRecord(parsed.ui) ? parsed.ui : {}
    return {
      version: PREFERENCES_VERSION,
      appName: base.appName,
      lastBackupAt: timestampOrNull(parsed.lastBackupAt),
      lastRestoreAt: timestampOrNull(parsed.lastRestoreAt),
      ui: {
        reduceMotion: ui.reduceMotion === true,
        highContrast: ui.highContrast === true,
      },
    }
  } catch {
    return base
  }
}

export function savePreferences(value: Preferences): boolean {
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

/** Purely additive: two body classes. Default visual design is untouched. */
export function applyUiPreferences(ui: UiPreferences): void {
  if (typeof document === 'undefined') return
  document.body.classList.toggle('reduce-motion', ui.reduceMotion === true)
  document.body.classList.toggle('high-contrast', ui.highContrast === true)
}

/** All unsaved rich-editor drafts. Kept out of localStorage on purpose — a
 *  draft may contain large HTML and is only meaningful for the current tab. */
export function readDrafts(): Record<string, string> {
  const result: Record<string, string> = {}
  try {
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index)
      if (!key || !key.startsWith(DRAFT_PREFIX)) continue
      const value = sessionStorage.getItem(key)
      if (value !== null) result[key] = value
    }
  } catch {
    // sessionStorage blocked — drafts are best-effort.
  }
  return result
}

export function writeDrafts(drafts: Record<string, string>): void {
  try {
    for (const key of Object.keys(readDrafts())) sessionStorage.removeItem(key)
    for (const [key, value] of Object.entries(drafts)) {
      if (key.startsWith(DRAFT_PREFIX)) sessionStorage.setItem(key, value)
    }
  } catch {
    // Quota / blocked storage: a draft is never worth failing a restore.
  }
}

/** Removes drafts that carry no content at all. Never drops a real draft. */
export function clearEmptyDrafts(): number {
  let removed = 0
  try {
    for (const [key, value] of Object.entries(readDrafts())) {
      const plain = value.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim()
      if (!plain && !/<img\b/i.test(value)) {
        sessionStorage.removeItem(key)
        removed += 1
      }
    }
  } catch {
    return 0
  }
  return removed
}
