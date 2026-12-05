import { computed } from 'vue'
import { formatSize, formatSpeed } from '@/utils/format'

/**
 * Aggregated stats for the overview bar.
 */
export function useOverviewStats (viewData, speedUnit) {
  return computed(() => {
    const totalCount = viewData.value.length
    const onlineCount = viewData.value.filter(item => item.uptime > 0).length
    const onlinePercent = totalCount === 0 ? 0 : Math.round(onlineCount / totalCount * 100)

    const regions = new Set(viewData.value.map(item => item.location).filter(loc => loc && loc !== 'un'))
    const uniqueRegions = regions.size

    const trafficRecv = viewData.value.reduce((sum, item) => sum + (item.traffic_1m_recv || 0), 0)
    const trafficSent = viewData.value.reduce((sum, item) => sum + (item.traffic_1m_sent || 0), 0)
    const totalTrafficRecv = formatSize(trafficRecv)
    const totalTrafficSent = formatSize(trafficSent)

    const speedRecv = viewData.value.reduce((sum, item) => sum + (item.net_recv || 0), 0)
    const speedSent = viewData.value.reduce((sum, item) => sum + (item.net_sent || 0), 0)
    const totalSpeedRecv = formatSpeed(speedRecv, speedUnit.value === 'bit')
    const totalSpeedSent = formatSpeed(speedSent, speedUnit.value === 'bit')

    return {
      onlineCount,
      totalCount,
      onlinePercent,
      uniqueRegions,
      totalTrafficRecv,
      totalTrafficSent,
      totalSpeedRecv,
      totalSpeedSent,
    }
  })
}
