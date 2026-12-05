<template>
  <v-row class="frosted-glass mb-4 pa-2 align-center justify-space-between" no-gutters>
    <v-col class="d-flex align-center" cols="auto">
      <v-card-title class="text-headline-large text-left mr-2 font-weight-bold">{{ $t('app.title') }}</v-card-title>
    </v-col>

    <v-col class="d-flex align-center align-self-center" cols="4" style="min-width: 12em;">
      <v-text-field
        v-model="search"
        class="mr-2"
        clearable
        hide-details
        prepend-inner-icon="mdi-magnify"
      >
        <template #append-inner>
          <div class="d-none d-md-flex align-center">
            <v-chip
              v-for="keyword in searchKeywords"
              :key="keyword"
              class="mr-1 cursor-pointer"
              size="x-small"
              @click="search = keyword"
            >
              {{ keyword }}
            </v-chip>
          </div>
        </template>
      </v-text-field>
    </v-col>

    <v-col class="d-flex align-center align-self-center" cols="auto">
      <v-select
        class="mr-2"
        hide-details="auto"
        item-title="text"
        item-value="value"
        :items="languageOptions"
        :model-value="locale"
        style="min-width: 8em"
        @update:model-value="emit('language-change', $event)"
      />

      <v-select
        class="mr-2"
        hide-details="auto"
        item-title="text"
        item-value="value"
        :items="pingIpVersionItems"
        :model-value="pingIpVersion"
        style="min-width: 6em"
        @update:model-value="emit('ping-ip-version-change', $event)"
      />

      <v-tooltip location="bottom">
        {{ speedUnit === 'bit' ? $t('actions.speedUnitBit') : $t('actions.speedUnitByte') }}
        <template #activator="{ props: activatorProps }">
          <v-btn v-bind="activatorProps" class="mr-2" icon @click="emit('toggle-speed-unit')">
            <v-icon>{{ speedUnit === 'bit' ? 'mdi-speedometer' : 'mdi-chip' }}</v-icon>
          </v-btn>
        </template>
      </v-tooltip>

      <v-tooltip location="bottom">
        {{ $t('actions.showGlobe') }}
        <template #activator="{ props: activatorProps }">
          <v-btn v-bind="activatorProps" class="mr-2" icon @click="emit('open-globe')">
            <v-icon>mdi-earth</v-icon>
          </v-btn>
        </template>
      </v-tooltip>

      <v-tooltip location="bottom">
        {{ $t('actions.changeBackground') }}
        <template #activator="{ props: activatorProps }">
          <v-btn v-bind="activatorProps" class="mr-2 btn-change-bg" icon @click="emit('change-background')">
            <v-icon>mdi-image-sync-outline</v-icon>
          </v-btn>
        </template>
      </v-tooltip>

      <v-btn class="mr-2" icon @click="emit('toggle-dark-mode')">
        <v-icon>mdi-theme-light-dark</v-icon>
      </v-btn>

      <v-btn class="mr-2" :color="isRefreshEnabled ? 'error' : 'success'" icon @click="emit('toggle-refresh')">
        <v-icon>{{ isRefreshEnabled ? 'mdi-pause' : 'mdi-refresh' }}</v-icon>
      </v-btn>
    </v-col>
  </v-row>
</template>

<script setup>
  import { searchKeywords } from '@/composables/useServerSearch'
  import { languageOptions } from '@/i18n'

  defineProps({
    locale: { type: String, required: true },
    pingIpVersion: { type: String, required: true },
    pingIpVersionItems: { type: Array, required: true },
    speedUnit: { type: String, required: true },
    isRefreshEnabled: { type: Boolean, required: true },
  })

  const emit = defineEmits([
    'language-change',
    'ping-ip-version-change',
    'toggle-speed-unit',
    'open-globe',
    'change-background',
    'toggle-dark-mode',
    'toggle-refresh',
  ])

  const search = defineModel('search', { type: String, default: '' })
</script>
