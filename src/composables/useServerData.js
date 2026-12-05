import axios from 'axios'
import { ref } from 'vue'

const refreshIntervalMs = 1000
const minFetchIntervalMs = 800
const requestTimeoutMs = 1000
const baseUrl = import.meta.env.VITE_API_BASE_URL || ''

function createApiConfigs () {
  return [
    { key: 'cpu', url: '/api/cpu', intervalMs: 1000, lastFetch: 0 },
    { key: 'net', url: '/api/net', intervalMs: 1000, lastFetch: 0 },
    { key: 'ping', url: '/api/ping', intervalMs: 10_000, lastFetch: 0 },
    { key: 'info', url: '/api/info', intervalMs: 30_000, lastFetch: 0 },
    { key: 'mem', url: '/api/mem', intervalMs: 10_000, lastFetch: 0 },
    { key: 'disk', url: '/api/disk', intervalMs: 10_000, lastFetch: 0 },
    { key: 'traffic', url: '/api/traffic', intervalMs: 10_000, lastFetch: 0 },
    { key: 'traffic_1d', url: '/api/traffic/last-day', intervalMs: 60_000, lastFetch: 0 },
    { key: 'traffic_1m', url: '/api/traffic/last-month', intervalMs: 60_000, lastFetch: 0 },
  ]
}

function mergeMetricRow (existing, incoming) {
  if (!existing) {
    return incoming
  }
  const merged = { ...existing }
  for (const [field, value] of Object.entries(incoming)) {
    if (value === null || value === undefined) {
      continue
    }
    if (typeof value === 'string' && value.trim() === '' && existing[field]) {
      continue
    }
    merged[field] = value
  }
  return merged
}

/**
 * Polls the metric APIs and merges the rows into `db` (one entry per host).
 * `onData` is called after every successful merge.
 */
export function useServerData (onData) {
  const db = ref([])
  const isRefreshEnabled = ref(true)
  const apiConfigs = createApiConfigs()

  let refreshTimer = null
  let pendingFetchTimer = null
  let lastFetchStartAt = 0
  let fetchInFlight = false

  async function fetchData () {
    // 上一轮请求还没结束（网络差时可能很慢），直接跳过，避免请求堆积
    if (fetchInFlight) {
      return
    }

    const now = Date.now()
    const elapsed = now - lastFetchStartAt

    // 节流：0.8 秒内最多发起一次请求，多余的调用延迟到窗口结束后补发一次
    if (elapsed < minFetchIntervalMs) {
      scheduleFetch(minFetchIntervalMs - elapsed)
      return
    }

    const pendingConfigs = apiConfigs.filter(config =>
      (now - config.lastFetch) >= config.intervalMs,
    )

    if (pendingConfigs.length === 0) {
      return
    }

    lastFetchStartAt = now
    fetchInFlight = true
    let hasFailedRequest = false

    const pendingRequests = pendingConfigs.map(config => {
      // 请求发出时就标记时间，避免慢响应期间被重复发起
      config.lastFetch = now
      return axios.get(`${baseUrl}${config.url}`, { timeout: requestTimeoutMs })
        .then(res => {
          if (!res || !Array.isArray(res.data)) {
            config.lastFetch = 0
            hasFailedRequest = true
            return { key: config.key, res: null }
          }
          return { key: config.key, res }
        })
        .catch(error => {
          console.error(`Fetch failed for ${config.url}`, error)
          // 失败的接口下一轮立即重试
          config.lastFetch = 0
          hasFailedRequest = true
          return { key: config.key, res: null }
        })
    })

    try {
      const results = await Promise.all(pendingRequests)
      const dataMap = new Map(db.value.map(row => [row.host, row]))

      for (const { key, res } of results) {
        if (!res || !Array.isArray(res.data)) {
          continue
        }

        for (const row of res.data.filter(
          row => row.host && String(row.host).trim() !== '',
        )) {
          const host = row.host
          if (!dataMap.has(host)) {
            dataMap.set(host, { host })
          }
          const item = dataMap.get(host)
          item[key] = mergeMetricRow(item[key], row)
        }
      }

      db.value = Array.from(dataMap.values())
      onData?.()
    } catch (error) {
      console.error('fetchData error:', error)
    } finally {
      fetchInFlight = false
      if (hasFailedRequest && isRefreshEnabled.value) {
        const retryDelay = Math.max(0, minFetchIntervalMs - (Date.now() - lastFetchStartAt))
        scheduleFetch(retryDelay)
      }
    }
  }

  function scheduleFetch (delay) {
    if (pendingFetchTimer !== null) {
      return
    }
    pendingFetchTimer = window.setTimeout(() => {
      pendingFetchTimer = null
      fetchData()
    }, Math.max(0, delay))
  }

  function stopRefreshTimer () {
    if (refreshTimer !== null) {
      clearInterval(refreshTimer)
      refreshTimer = null
    }
    if (pendingFetchTimer !== null) {
      clearTimeout(pendingFetchTimer)
      pendingFetchTimer = null
    }
  }

  function startRefreshTimer () {
    stopRefreshTimer()
    refreshTimer = window.setInterval(() => {
      fetchData()
    }, refreshIntervalMs)
  }

  function toggleRefresh () {
    isRefreshEnabled.value = !isRefreshEnabled.value
    if (isRefreshEnabled.value) {
      startRefreshTimer()
    } else {
      stopRefreshTimer()
    }
  }

  function start () {
    fetchData()
    if (isRefreshEnabled.value) {
      startRefreshTimer()
    }
  }

  return {
    db,
    isRefreshEnabled,
    start,
    stop: stopRefreshTimer,
    toggleRefresh,
  }
}
