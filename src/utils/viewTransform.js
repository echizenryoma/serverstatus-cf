import { formatSize, formatSpeed } from '@/utils/format'

/**
 * Pure transforms that turn raw API rows into table view rows.
 *
 * Every function that depends on UI state receives an `options` object:
 * { t, speedUnit, showPingLatency, pingIpVersion, showEstimatedDailyTraffic, showEstimatedMonthlyTraffic }
 */

const PING_METRIC_SUFFIXES = ['cm', 'ct', 'cu']
const maxHistoryPoints = 60

function getHostLocation (host) {
  return host && host.includes('-') ? host.split('-').pop().trim().toLowerCase() : ''
}

export function initializeView (host) {
  return {
    host,
    uptime: 0,
    ipv4: '-',
    ipv6: '-',
    location: getHostLocation(host) || 'un',
    cpu: 0,
    memory: 0,
    disk: 0,
    load: 0,
    net_recv: 0,
    net_sent: 0,
    traffic_1d_recv: 0,
    traffic_1d_sent: 0,
    traffic_1m_recv: 0,
    traffic_1m_sent: 0,
    traffic_quota: 0,
    load_detail: '-',
    cpu_cores: 0,
    cpu_detail: '-',
    memory_detail: '-',
    swap_detail: '-',
    disk_detail: '-',
    network_detail: '-',
    traffic_detail: '-',
    monthly_traffic_detail: '-',
    ping_cm: 500,
    ping_ct: 500,
    ping_cu: 500,
    lossv4_detail: '-',
    pingv4_detail: '-',
    lossv6_detail: '-',
    pingv6_detail: '-',
    cpu_module: '-',
    os: '-',
    kernel: '-',
    chart: {
      speed: [],
      latency: [],
    },
  }
}

export function formatViewDataItem (item, view, options) {
  if (!item?.host) {
    return null
  }

  const newView = view || initializeView(item.host)

  if (view && item.cpu?.uptime && item.cpu.uptime < view.uptime) {
    return view
  }

  updateInfoView(item.info, newView, item.host, options)
  updateCpuView(item.cpu, newView)
  updateMemoryView(item.mem, newView)
  updateDiskView(item.disk, newView)
  updateNetworkView(item.net, newView, options)
  updateTrafficView(item.traffic, item.traffic_1d, item.traffic_1m, newView, options)
  updatePingView(item.ping, newView, options)

  return newView
}

export function buildViewData (db, previousViewData, options) {
  const previousViewDataMap = new Map(previousViewData.map(r => [r.host, r]))
  return db.map(item => formatViewDataItem(item, previousViewDataMap.get(item.host), options))
}

export function updateChartSeriesNames (viewData, t) {
  const speedNames = [t('table.title.receive'), t('table.title.send')]
  const latencyNames = [t('table.title.cm'), t('table.title.ct'), t('table.title.cu')]
  for (const view of viewData) {
    if (view.chart?.speed?.length) {
      for (const [i, s] of view.chart.speed.entries()) {
        if (speedNames[i] !== undefined) {
          s.name = speedNames[i]
        }
      }
    }
    if (view.chart?.latency?.length) {
      for (const [i, s] of view.chart.latency.entries()) {
        if (latencyNames[i] !== undefined) {
          s.name = latencyNames[i]
        }
      }
    }
  }
}

function updateInfoView (info, view, host, { speedUnit }) {
  const hostLocation = getHostLocation(host)
  if (!info) {
    if ((!view.location || view.location === 'un') && hostLocation) {
      view.location = hostLocation
    }
    return
  }
  const isBit = speedUnit === 'bit'
  view.ipv4 = info.have_ipv4 || view.ipv4 || ''
  view.ipv6 = info.have_ipv6 || view.ipv6 || ''
  view.location = (info.loc || hostLocation || view.location || 'un').toLowerCase()
  if (info.down_mbps > 0 || info.up_mbps > 0 || view.network_detail === '-') {
    view.network_detail = `${formatSpeed((info.down_mbps || 0) / 8 * 1000 * 1000, isBit)} / ${formatSpeed((info.up_mbps || 0) / 8 * 1000 * 1000, isBit)}`
  }
  view.cpu_module = info.cpu || view.cpu_module || '-'
  view.os = info.os || view.os || '-'
  view.kernel = info.kernel || view.kernel || '-'
  if (info.traffic_quota_gb > 0 || view.traffic_quota === 0) {
    view.traffic_quota = (info.traffic_quota_gb || 0) * 1000 * 1000 * 1000
  }
}

function updateCpuView (cpu, view) {
  if (!cpu) {
    return
  }
  const load1 = Number(cpu.load1) || 0
  const load5 = Number(cpu.load5) || 0
  const load15 = Number(cpu.load15) || 0
  const usageSystem = Number(cpu.usage_system) || 0
  const usageUser = Number(cpu.usage_user) || 0
  const usageSteal = Number(cpu.usage_steal) || 0

  view.uptime = cpu.uptime ?? view.uptime ?? 0
  view.load = load1.toFixed(2)
  view.cpu = Math.round(usageUser + usageSystem + usageSteal) || 0
  view.load_detail = `${load1.toFixed(2)} / ${load5.toFixed(2)} / ${load15.toFixed(2)}`
  view.cpu_detail = `${usageSystem.toFixed(2)}% / ${usageUser.toFixed(2)}% / ${usageSteal.toFixed(2)}%`
  view.cpu_cores = cpu.n_cpus || view.cpu_cores || 0
}

function updateMemoryView (mem, view) {
  if (!mem) {
    return
  }
  const used = Number(mem.used) || 0
  const total = Number(mem.total) || 0
  if (total <= 0 && view.memory_detail !== '-') {
    return
  }
  const swapTotal = Number(mem.swap_total) || 0
  const swapFree = Number(mem.swap_free) || 0
  const percent = total > 0 ? Math.round(used / total * 100) : 0

  view.memory = percent
  view.memory_detail = `${formatSize(used, { standard: 'iec' })} (${percent}%) / ${formatSize(total, { standard: 'iec' })}`
  view.swap_detail = swapTotal > 0
    ? `${formatSize((swapTotal - swapFree), { standard: 'iec' })} (${Math.round((swapTotal - swapFree) / swapTotal * 100)}%) / ${formatSize(swapTotal, { standard: 'iec' })}`
    : '-'
}

function updateDiskView (disk, view) {
  if (!disk) {
    return
  }
  const used = Number(disk.used) || 0
  const total = Number(disk.total) || 0
  if (total <= 0 && view.disk_detail !== '-') {
    return
  }
  const percent = total > 0 ? Math.round(used / total * 100) : 0

  view.disk = percent
  view.disk_detail = `${formatSize(used, { standard: 'iec' })} (${percent}%) / ${formatSize(total, { standard: 'iec' })}`
}

function updateNetworkView (net, view, { t }) {
  if (!net) {
    return
  }
  view.net_recv = Number(net.bytes_recv) || 0
  view.net_sent = Number(net.bytes_sent) || 0
  view.chart.speed = appendChartPoints(
    view.chart.speed,
    [t('table.title.receive'), t('table.title.send')],
    [net.bytes_recv, net.bytes_sent],
  )
}

function initializeChart (names) {
  const now = Date.now()
  return names.map(name => ({
    name,
    data: Array.from({ length: maxHistoryPoints }, (_, i) => [
      now - (maxHistoryPoints - i + 1) * 1000,
      0,
    ]),
  }))
}

function appendChartPoints (chart, names, values) {
  const now = Date.now()
  const series = chart?.length ? chart : initializeChart(names)

  for (const [index, value] of values.entries()) {
    const data = series[index]?.data || []
    if (data.length >= maxHistoryPoints) {
      data.shift()
    }
    data.push([now, value])
  }

  return series
}

function calculateTrafficRange (currentTraffic, previousTraffic, uptimeMs, rangeStart) {
  const elapsedMs = Date.now() - rangeStart.getTime()
  const hasSnapshot = previousTraffic && uptimeMs > elapsedMs
  const curRecv = Number(currentTraffic?.bytes_recv) || 0
  const curSent = Number(currentTraffic?.bytes_sent) || 0
  const prevRecv = Number(previousTraffic?.bytes_recv) || 0
  const prevSent = Number(previousTraffic?.bytes_sent) || 0

  if (hasSnapshot) {
    return {
      recv: Math.max(0, curRecv - prevRecv),
      sent: Math.max(0, curSent - prevSent),
    }
  }

  if (uptimeMs <= 0) {
    return { recv: 0, sent: 0 }
  }

  const rate = elapsedMs / uptimeMs
  return {
    recv: Math.max(0, curRecv * rate),
    sent: Math.max(0, curSent * rate),
  }
}

function estimateTrafficRange (traffic, rangeStart, rangeEnd) {
  const elapsedMs = Date.now() - rangeStart.getTime()
  if (elapsedMs < 60 * 1000) {
    return traffic
  }

  const rate = (rangeEnd.getTime() - rangeStart.getTime()) / elapsedMs
  return {
    recv: traffic.recv * rate,
    sent: traffic.sent * rate,
  }
}

function getTrafficRangeBoundaries (now = new Date()) {
  const year = now.getUTCFullYear()
  const month = now.getUTCMonth()
  const day = now.getUTCDate()

  return {
    dayStart: new Date(Date.UTC(year, month, day, 0, 5, 0, 0)),
    nextDayStart: new Date(Date.UTC(year, month, day + 1)),
    monthStart: new Date(Date.UTC(year, month, 1, 0, 5, 0, 0)),
    nextMonthStart: new Date(Date.UTC(year, month + 1, 1)),
  }
}

function getTrafficViewData (currentTraffic, previousTraffic, uptimeMs, rangeStart, rangeEnd, shouldEstimate) {
  const traffic = calculateTrafficRange(currentTraffic, previousTraffic, uptimeMs, rangeStart)
  return shouldEstimate
    ? estimateTrafficRange(traffic, rangeStart, rangeEnd)
    : traffic
}

function formatQuotaUsageDetail (totalTraffic, quota) {
  if (quota > 0) {
    const usage = Math.round(totalTraffic / quota * 100)
    return `${formatSize(totalTraffic)} (${usage}%) / ${formatSize(quota)}`
  }

  return `${formatSize(totalTraffic)} / ${formatSize(quota)}`
}

function updateTrafficView (currentTraffic, last1dTraffic, last1mTraffic, view, options) {
  if (!currentTraffic) {
    return
  }

  const uptimeMs = view.uptime * 1000
  const { dayStart, nextDayStart, monthStart, nextMonthStart } = getTrafficRangeBoundaries()
  const dailyTraffic = getTrafficViewData(
    currentTraffic,
    last1dTraffic,
    uptimeMs,
    dayStart,
    nextDayStart,
    options.showEstimatedDailyTraffic,
  )
  view.traffic_1d_recv = dailyTraffic.recv
  view.traffic_1d_sent = dailyTraffic.sent

  const monthlyTraffic = getTrafficViewData(
    currentTraffic,
    last1mTraffic,
    uptimeMs,
    monthStart,
    nextMonthStart,
    options.showEstimatedMonthlyTraffic,
  )

  view.traffic_1m_recv = monthlyTraffic.recv
  view.traffic_1m_sent = monthlyTraffic.sent

  const curRecv = Number(currentTraffic.bytes_recv) || 0
  const curSent = Number(currentTraffic.bytes_sent) || 0
  const totalTraffic = curRecv + curSent
  view.traffic_detail = `${formatSize(curRecv)} / ${formatSize(curSent)} / ${formatSize(totalTraffic)}`
  const monthlyTotalTraffic = monthlyTraffic.recv + monthlyTraffic.sent
  view.monthly_traffic_detail = formatQuotaUsageDetail(monthlyTotalTraffic, view.traffic_quota)
}

function normalizePingMetric (value, max) {
  if (value === null || value === undefined) {
    return max
  }
  return Math.min(max, Math.round(value || 0))
}

function getPingMetrics (ping, version) {
  return PING_METRIC_SUFFIXES.reduce((metrics, suffix) => {
    metrics.ping[suffix] = normalizePingMetric(ping[`ping_${suffix}${version}`], 500)
    metrics.loss[suffix] = normalizePingMetric(ping[`loss_${suffix}${version}`], 100)
    return metrics
  }, { ping: {}, loss: {} })
}

function formatPingDetail (metrics, unit = '') {
  return PING_METRIC_SUFFIXES
    .map(suffix => `${metrics[suffix]}${unit}`)
    .join(' / ')
}

function resolvePingIpVersion (view, pingIpVersion) {
  if (pingIpVersion === 'v6') {
    return true
  }
  if (pingIpVersion === 'v4') {
    return false
  }
  // 'auto' mode: prefer IPv6, fallback to IPv4
  return view.ipv6 === 'yes'
}

function updatePingView (ping, view, { t, showPingLatency, pingIpVersion }) {
  if (!ping) {
    return
  }
  const ipv6Metrics = getPingMetrics(ping, 'v6')
  const ipv4Metrics = getPingMetrics(ping, 'v4')

  // Always compute detail strings for both versions
  view.lossv4_detail = formatPingDetail(ipv4Metrics.loss, '%')
  view.pingv4_detail = formatPingDetail(ipv4Metrics.ping, ' ms')
  view.lossv6_detail = formatPingDetail(ipv6Metrics.loss, '%')
  view.pingv6_detail = formatPingDetail(ipv6Metrics.ping, ' ms')

  // Determine which IP version to use for table display and latency chart
  const activeMetrics = resolvePingIpVersion(view, pingIpVersion) ? ipv6Metrics : ipv4Metrics

  const metricType = showPingLatency ? 'ping' : 'loss'
  for (const suffix of PING_METRIC_SUFFIXES) {
    view[`ping_${suffix}`] = activeMetrics[metricType][suffix]
  }

  view.chart.latency = appendChartPoints(
    view.chart.latency,
    PING_METRIC_SUFFIXES.map(suffix => t(`table.title.${suffix}`)),
    PING_METRIC_SUFFIXES.map(suffix => activeMetrics.ping[suffix]),
  )
}
