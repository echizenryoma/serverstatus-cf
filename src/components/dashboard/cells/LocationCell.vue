<template>
  <template v-if="location && location !== '-'">
    <v-tooltip location="top">
      {{ getRegionDisplayName(location, locale || 'zhHans') || location }}
      <template #activator="{ props: activatorProps }">
        <span v-bind="activatorProps" :class="'fi fi-' + getFlagCode(location)" />
      </template>
    </v-tooltip>
  </template>

  <span v-else class="text-medium-emphasis">-</span>
</template>

<script setup>
  import { useI18n } from 'vue-i18n'
  import { getFlagCode } from '@/utils/format'
  import { getRegionDisplayName } from '@/utils/geo'

  defineProps({
    location: { type: String, default: '' },
  })

  const { locale } = useI18n()
</script>
