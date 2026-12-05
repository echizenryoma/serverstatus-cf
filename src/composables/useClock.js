import { ref } from 'vue'
import { useDisplay } from 'vuetify'

/**
 * Localized current date/time strings, refreshed every second while running.
 */
export function useClock (locale) {
  const display = useDisplay()
  const currentDate = ref('')
  const currentTime = ref('')
  let clockTimer = null

  function updateClock () {
    const now = new Date()
    const isSmallScreen = display.smAndDown.value
    currentDate.value = now.toLocaleDateString(locale.value, isSmallScreen
      ? { year: 'numeric', month: 'short', day: 'numeric' }
      : { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
    )
    currentTime.value = now.toLocaleTimeString(locale.value, isSmallScreen ? undefined : { timeZoneName: 'short' })
  }

  function startClock () {
    updateClock()
    clockTimer = window.setInterval(() => updateClock(), 1000)
  }

  function stopClock () {
    if (clockTimer) {
      clearInterval(clockTimer)
      clockTimer = null
    }
  }

  return {
    currentDate,
    currentTime,
    updateClock,
    startClock,
    stopClock,
  }
}
