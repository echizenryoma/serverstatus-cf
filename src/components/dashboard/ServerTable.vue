<template>
  <v-data-table
    v-model:sort-by="sortBy"
    class="elevation-1 frosted-table rounded-xl"
    :expanded="expanded"
    fixed-header
    :headers="headers"
    height="calc(86vh)"
    initial-sort-order="desc"
    item-value="host"
    :items="items"
    :items-per-page="-1"
    @click:row="toggleExpand"
  >
    <template #bottom />

    <template #item.os="{ item }">
      <OsCell :os="item.os" />
    </template>

    <template #item.uptime="{ item }">
      {{ formatSeconds(item.uptime) }}
    </template>

    <template #item.location="{ item }">
      <LocationCell :location="item.location" />
    </template>

    <template v-for="key in netProtoKeys" :key="key" #[`item.${key}`]="{ item }">
      <NetProtoCell :value="item[key]" />
    </template>

    <template v-for="key in speedKeys" :key="key" #[`item.${key}`]="{ item }">
      {{ formatSpeed(item[key], speedUnit === 'bit') }}
    </template>

    <template v-for="key in trafficKeys" :key="key" #[`item.${key}`]="{ item }">
      {{ formatSize(item[key]) }}
    </template>

    <template v-for="(getColor, key) in usageColors" :key="key" #[`item.${key}`]="{ item }">
      <v-progress-circular :color="`${getColor(item[key])}`" :model-value="item[key]">
        {{ item[key] }}%
      </v-progress-circular>
    </template>

    <template v-for="key in pingKeys" :key="key" #[`item.${key}`]="{ item }">
      <PingCell :show-latency="showPingLatency" :value="item[key]" />
    </template>

    <template #expanded-row="{ columns, item }">
      <ExpandedRow
        :columns="columns"
        :item="item"
        :ping-ip-version="pingIpVersion"
        :show-estimated-monthly-traffic="showEstimatedMonthlyTraffic"
        :speed-unit="speedUnit"
      />
    </template>
  </v-data-table>
</template>

<script setup>
  import ExpandedRow from '@/components/ExpandedRow.vue'
  import { formatSeconds, formatSize, formatSpeed } from '@/utils/format'
  import { getCPUColor, getDiskColor, getMemoryColor } from '@/utils/ui'
  import LocationCell from './cells/LocationCell.vue'
  import NetProtoCell from './cells/NetProtoCell.vue'
  import OsCell from './cells/OsCell.vue'
  import PingCell from './cells/PingCell.vue'

  defineProps({
    items: { type: Array, required: true },
    headers: { type: Array, required: true },
    speedUnit: { type: String, required: true },
    showPingLatency: { type: Boolean, required: true },
    pingIpVersion: { type: String, required: true },
    showEstimatedMonthlyTraffic: { type: Boolean, required: true },
  })

  const sortBy = defineModel('sortBy', { type: Array, default: () => [] })
  const expanded = defineModel('expanded', { type: Array, default: () => [] })

  const netProtoKeys = ['ipv4', 'ipv6']
  const speedKeys = ['net_recv', 'net_sent']
  const trafficKeys = ['traffic_1d_recv', 'traffic_1d_sent', 'traffic_1m_recv', 'traffic_1m_sent']
  const usageColors = { cpu: getCPUColor, memory: getMemoryColor, disk: getDiskColor }
  const pingKeys = ['ping_cm', 'ping_ct', 'ping_cu']

  function toggleExpand (_, { item }) {
    const index = expanded.value.indexOf(item.host)
    if (index === -1) {
      expanded.value.push(item.host)
    } else {
      expanded.value.splice(index, 1)
    }
  }
</script>
