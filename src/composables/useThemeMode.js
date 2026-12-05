import { ref } from 'vue'
import { useTheme } from 'vuetify'

const darkQuery = '(prefers-color-scheme: dark)'

/**
 * Dark mode state that follows the OS preference and can be toggled manually.
 */
export function useThemeMode () {
  const theme = useTheme()
  const darkMode = ref(typeof window !== 'undefined' && window.matchMedia && window.matchMedia(darkQuery).matches)

  let themeMediaQuery = null
  let themeChangeHandler = null

  function updateTheme (mode) {
    darkMode.value = mode
    theme.change(mode ? 'dark' : 'light')
  }

  function toggleDarkMode () {
    updateTheme(!darkMode.value)
  }

  function bindThemePreferenceListener () {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return
    }

    themeMediaQuery = window.matchMedia(darkQuery)
    updateTheme(themeMediaQuery.matches)
    themeChangeHandler = ({ matches }) => {
      updateTheme(matches)
    }
    themeMediaQuery.addEventListener('change', themeChangeHandler)
  }

  function unbindThemePreferenceListener () {
    if (themeMediaQuery && themeChangeHandler) {
      themeMediaQuery.removeEventListener('change', themeChangeHandler)
    }
  }

  return {
    darkMode,
    toggleDarkMode,
    bindThemePreferenceListener,
    unbindThemePreferenceListener,
  }
}
