import { computed } from 'vue'

const boldHeader = () => ({ style: 'font-weight: bold;' })

function column (title, key, minWidth, extra = {}) {
  return { title, key, align: 'center', ...(minWidth ? { minWidth } : {}), headerProps: boldHeader(), ...extra }
}

function clickableGroup (title, onClick, children) {
  return {
    title,
    align: 'center',
    headerProps: {
      style: 'font-weight: bold; cursor: pointer;',
      onClick: () => onClick(),
    },
    children,
  }
}

/**
 * Header definitions for the server table. The daily/monthly traffic and ping
 * group headers are clickable and call the given toggle handlers.
 */
export function useTableHeaders (t, state, handlers) {
  const { showEstimatedDailyTraffic, showEstimatedMonthlyTraffic, showPingLatency, pingIpVersion } = state
  const { toggleDailyTraffic, toggleMonthlyTraffic, togglePingLatency } = handlers

  const trafficChildren = prefix => [
    column(t('table.title.receive'), `${prefix}_recv`, '8em', { prependIcon: 'mdi-download' }),
    column(t('table.title.send'), `${prefix}_sent`, '8em', { prependIcon: 'mdi-upload' }),
  ]

  return computed(() => [
    column(t('table.title.node'), 'host', '8em', { fixed: true }),
    column(t('table.title.os'), 'os', '4em'),
    column(t('table.title.uptime'), 'uptime', '6em'),
    {
      title: t('table.title.networkStack'),
      align: 'center',
      headerProps: boldHeader(),
      children: [
        column(t('table.title.ipv4'), 'ipv4'),
        column(t('table.title.ipv6'), 'ipv6'),
      ],
    },
    column(t('table.title.location'), 'location', '6em'),
    column(t('table.title.load'), 'load', '6em'),
    {
      title: t('table.title.speed'),
      align: 'center',
      headerProps: boldHeader(),
      children: trafficChildren('net'),
    },
    clickableGroup(
      t(showEstimatedDailyTraffic.value ? 'table.title.estimatedDailyTraffic' : 'table.title.dailyTraffic'),
      toggleDailyTraffic,
      trafficChildren('traffic_1d'),
    ),
    clickableGroup(
      t(showEstimatedMonthlyTraffic.value ? 'table.title.estimatedMonthlyTraffic' : 'table.title.monthlyTraffic'),
      toggleMonthlyTraffic,
      trafficChildren('traffic_1m'),
    ),
    column(t('table.title.cpu'), 'cpu', '6em'),
    column(t('table.title.memory'), 'memory', '6em'),
    column(t('table.title.disk'), 'disk', '6em'),
    clickableGroup(
      t(showPingLatency.value ? 'table.title.latency' : 'table.title.loss') + ' (' + t('table.title.ping' + pingIpVersion.value.charAt(0).toUpperCase() + pingIpVersion.value.slice(1)) + ')',
      togglePingLatency,
      [
        column(t('table.title.cm'), 'ping_cm', '6em'),
        column(t('table.title.ct'), 'ping_ct', '6em'),
        column(t('table.title.cu'), 'ping_cu', '6em'),
      ],
    ),
  ])
}
