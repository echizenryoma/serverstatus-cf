<template>
  <template v-if="os && os !== '-'">
    <v-tooltip location="top">
      {{ os }}
      <template #activator="{ props: activatorProps }">
        <span v-bind="activatorProps" class="d-inline-flex align-center justify-center">
          <svg
            v-if="osInfo.isSvg"
            class="v-icon v-icon--size-default"
            :style="{ color: osInfo.color, width: '22px', height: '22px' }"
            viewBox="0 0 24 24"
          >
            <path :d="osInfo.svgPath" fill="currentColor" />
          </svg>

          <v-icon
            v-else
            :color="osInfo.color"
            size="default"
          >
            {{ osInfo.icon }}
          </v-icon>
        </span>
      </template>
    </v-tooltip>
  </template>

  <span v-else class="text-medium-emphasis">-</span>
</template>

<script setup>
  import { computed } from 'vue'
  import { getOSInfo } from '@/utils/ui'

  const props = defineProps({
    os: { type: String, default: '' },
  })

  const osInfo = computed(() => getOSInfo(props.os))
</script>
