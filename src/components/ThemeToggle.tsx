import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

type Theme = 'light' | 'dark'

function getInitialTheme(): Theme {
  try {
    const savedTheme = localStorage.getItem('landlens-theme')

    if (savedTheme === 'dark' || savedTheme === 'light') {
      return savedTheme
    }
  } catch {
    // Use light mode if browser storage is unavailable.
  }

  return 'light'
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-landlens-theme',
      theme
    )

    try {
      localStorage.setItem('landlens-theme', theme)
    } catch {
      // The theme still works for the current session.
    }
  }, [theme])

  const toggleTheme = () => {
    setTheme((currentTheme) =>
      currentTheme === 'light' ? 'dark' : 'light'
    )
  }

  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      className="landlens-theme-toggle"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
    >
      {isDark ? <Sun size={17} /> : <Moon size={17} />}

      <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
    </button>
  )
}