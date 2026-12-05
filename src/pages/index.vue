<template>
  <v-container fluid style="max-width: 125em;">
    <DashboardToolbar
      v-model:search="search"
      :is-refresh-enabled="isRefreshEnabled"
      :locale="locale"
      :ping-ip-version="pingIpVersion"
      :ping-ip-version-items="pingIpVersionItems"
      :speed-unit="speedUnit"
      @change-background="changeBackgroundImage"
      @language-change="toggleLanguageChange"
      @open-globe="showGlobeDialog = true"
      @ping-ip-version-change="togglePingIpVersion"
      @toggle-dark-mode="toggleDarkMode"
      @toggle-refresh="toggleRefresh"
      @toggle-speed-unit="toggleSpeedUnit"
    />

    <!-- Overview Stats Bar -->
    <OverviewBar
      :overview="overview"
      :show-estimated-monthly-traffic="showEstimatedMonthlyTraffic"
      @open-globe="showGlobeDialog = true"
    />

    <ServerTable
      v-model:expanded="expandedRows"
      v-model:sort-by="sortBy"
      :headers="headers"
      :items="filteredViewData"
      :ping-ip-version="pingIpVersion"
      :show-estimated-monthly-traffic="showEstimatedMonthlyTraffic"
      :show-ping-latency="showPingLatency"
      :speed-unit="speedUnit"
    />

    <!-- 3D Earth Globe Modal Dialog -->
    <GlobeDialog
      v-model="showGlobeDialog"
      :is-dark="darkMode"
      :nodes="viewData"
      :speed-unit="speedUnit"
    />
  </v-container>
</template>

<script setup>
  import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
  import { useI18n } from 'vue-i18n'
  import DashboardToolbar from '@/components/dashboard/DashboardToolbar.vue'
  import ServerTable from '@/components/dashboard/ServerTable.vue'
  import GlobeDialog from '@/components/GlobeDialog.vue'
  import OverviewBar from '@/components/OverviewBar.vue'
  import { useClock } from '@/composables/useClock'
  import { useOverviewStats } from '@/composables/useOverviewStats'
  import { useServerData } from '@/composables/useServerData'
  import { useServerSearch } from '@/composables/useServerSearch'
  import { useTableHeaders } from '@/composables/useTableHeaders'
  import { useThemeMode } from '@/composables/useThemeMode'
  import { languageOptions } from '@/i18n'
  import { setBackgroundImage } from '@/utils/background'
  import { getCookie, setCookie } from '@/utils/preferences'
  import { buildViewData, updateChartSeriesNames } from '@/utils/viewTransform'
  import 'flag-icons/css/flag-icons.min.css'

  const { t, locale } = useI18n()
  const { changeBackgroundImage } = setBackgroundImage()

  const showGlobeDialog = ref(false)
  const expandedRows = ref([])
  const sortBy = ref([{ key: 'host', order: 'asc' }])
  const viewData = ref([])
  const speedUnit = ref('byte')
  const showPingLatency = ref(false)
  const pingIpVersion = ref('auto')
  const showEstimatedDailyTraffic = ref(false)
  const showEstimatedMonthlyTraffic = ref(false)

  const { db, isRefreshEnabled, start, stop, toggleRefresh } = useServerData(() => updateViewData())
  const { currentDate, currentTime, updateClock, startClock, stopClock } = useClock(locale)
  const { darkMode, toggleDarkMode, bindThemePreferenceListener, unbindThemePreferenceListener } = useThemeMode()
  const { search, filteredViewData } = useServerSearch(viewData, locale)
  const overviewStats = useOverviewStats(viewData, speedUnit)
  const headers = useTableHeaders(
    t,
    { showEstimatedDailyTraffic, showEstimatedMonthlyTraffic, showPingLatency, pingIpVersion },
    { toggleDailyTraffic, toggleMonthlyTraffic, togglePingLatency },
  )

  const title = computed(() => t('app.title'))
  watchEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = title.value
    }
  })

  const overview = computed(() => ({
    currentDate: currentDate.value,
    currentTime: currentTime.value,
    ...overviewStats.value,
  }))

  const languageMap = computed(() => new Map(languageOptions.map(obj => [obj.value, obj])))

  const pingIpVersionItems = computed(() => [
    { text: t('table.title.pingAuto'), value: 'auto' },
    { text: t('table.title.pingV4'), value: 'v4' },
    { text: t('table.title.pingV6'), value: 'v6' },
  ])

  function applySavedPreferences () {
    const savedLang = getCookie('lang')
    if (savedLang && languageMap.value.has(savedLang)) {
      locale.value = savedLang
    }

    const savedSpeedUnit = getCookie('speedUnit')
    if (['bit', 'byte'].includes(savedSpeedUnit)) {
      speedUnit.value = savedSpeedUnit
    }

    const savedPingIpVersion = getCookie('pingIpVersion')
    if (['auto', 'v4', 'v6'].includes(savedPingIpVersion)) {
      pingIpVersion.value = savedPingIpVersion
    }
  }

  function updateViewData () {
    if (!db.value || db.value.length === 0) {
      return
    }
    viewData.value = buildViewData(db.value, viewData.value, {
      t,
      speedUnit: speedUnit.value,
      showPingLatency: showPingLatency.value,
      pingIpVersion: pingIpVersion.value,
      showEstimatedDailyTraffic: showEstimatedDailyTraffic.value,
      showEstimatedMonthlyTraffic: showEstimatedMonthlyTraffic.value,
    })
  }

  function toggleLanguageChange (lang) {
    locale.value = lang
    setCookie('lang', lang)
    updateChartSeriesNames(viewData.value, t)
    updateViewData()
    updateClock()
  }

  function toggleSpeedUnit () {
    speedUnit.value = speedUnit.value === 'bit' ? 'byte' : 'bit'
    setCookie('speedUnit', speedUnit.value)
    updateViewData()
  }

  function togglePingLatency () {
    showPingLatency.value = !showPingLatency.value
    updateViewData()
  }

  function togglePingIpVersion (version) {
    pingIpVersion.value = version
    setCookie('pingIpVersion', version)
    for (const view of viewData.value) {
      view.chart.latency = null
    }
    updateViewData()
  }

  function toggleDailyTraffic () {
    const now = new Date()
    const startInDay = new Date(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    if (now - startInDay >= 60 * 1000) {
      showEstimatedDailyTraffic.value = !showEstimatedDailyTraffic.value
      updateViewData()
    }
  }

  function toggleMonthlyTraffic () {
    const now = new Date()
    const startInMonth = new Date(now.getUTCFullYear(), now.getUTCMonth(), 1)
    if (now - startInMonth >= 60 * 1000) {
      showEstimatedMonthlyTraffic.value = !showEstimatedMonthlyTraffic.value
      updateViewData()
    }
  }

  onMounted(() => {
    applySavedPreferences()
    startClock()
    start()
    bindThemePreferenceListener()
  })

  onBeforeUnmount(() => {
    stop()
    stopClock()
    unbindThemePreferenceListener()
  })
</script>
<style>
.frosted-glass,
.frosted-table {
  border-radius: 16px;
  overflow: hidden;
}

.frosted-glass {
  background-color: rgba(255, 255, 255, 0.84) !important;
}

.v-theme--dark .frosted-glass {
  background-color: rgba(30, 30, 30, 0.84) !important;
}

.v-data-table,
.v-data-table thead,
.v-data-table tbody tr {
  background-color: rgba(255, 255, 255, 0.64) !important;
}

.v-theme--dark .v-data-table,
.v-theme--dark .v-data-table thead,
.v-theme--dark .v-data-table tbody tr {
  background-color: rgba(30, 30, 30, 0.64) !important;
}

.v-data-table.v-data-table--fixed-header thead th {
  background-color: rgba(255, 255, 255, 0.92) !important;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.v-theme--dark .v-data-table.v-data-table--fixed-header thead th {
  background-color: rgba(30, 30, 30, 0.92) !important;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

@media (max-width: 768px) {
  .btn-change-bg {
    display: none !important;
  }
}
</style>
