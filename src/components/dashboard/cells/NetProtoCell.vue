<template>
  <v-tooltip :disabled="value !== 'nat'" location="top">
    {{ $t('table.tooltip.nat') }}
    <template #activator="{ props: activatorProps }">
      <v-icon v-bind="activatorProps" class="mr-1" :color="getNetProtoColor(value)">
        {{ getNetProtoIcon(value) }}
      </v-icon>
    </template>
  </v-tooltip>
</template>

<script setup>
  import { getNetProtoColor, getNetProtoIcon } from '@/utils/ui'

  defineProps({
    value: { type: null, default: null },
  })
</script>
