<template>
  <v-sheet class="rounded" :color="showLatency ? getLatencyColor(value) : getLossColor(value)">
    <template v-if="!showLatency">
      {{ formatLoss(value) }}
    </template>

    <template v-else>
      {{ formatLatency(value) }}
    </template>
  </v-sheet>
</template>

<script setup>
  import { formatLatency, formatLoss } from '@/utils/format'
  import { getLatencyColor, getLossColor } from '@/utils/ui'

  defineProps({
    value: { type: null, default: null },
    showLatency: { type: Boolean, default: false },
  })
</script>
