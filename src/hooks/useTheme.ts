import { useCallback, useEffect, useState } from 'react'

export type ThemeMode = 'light' | 'dark'

const THEME_STORAGE_KEY = 'landlens-theme'
const THEME_CHANGE_EVENT = 'landlens-theme-change'

export function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'dark' || saved === 'light') {
      return saved
    }
  } catch {
    // Ignore storage access errors and fall back to light mode.
  }
  return 'light'
}

export function applyThemeAttribute(theme: ThemeMode) {
  document.documentElement.setAttribute('data-landlens-theme', theme)
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme)

  useEffect(() => {
    applyThemeAttribute(theme)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Theme still applies for the active session.
    }
  }, [theme])

  useEffect(() => {
    const handleSync = (event: Event) => {
      const custom = event as CustomEvent<ThemeMode>
      if (custom.detail === 'light' || custom.detail === 'dark') {
        setThemeState(custom.detail)
      }
    }

    window.addEventListener(THEME_CHANGE_EVENT, handleSync)
    return () => window.removeEventListener(THEME_CHANGE_EVENT, handleSync)
  }, [])

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    setThemeState(nextTheme)
    window.dispatchEvent(
      new CustomEvent<ThemeMode>(THEME_CHANGE_EVENT, { detail: nextTheme })
    )
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'light' ? 'dark' : 'light')
  }, [setTheme, theme])

  return {
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme,
  }
}
