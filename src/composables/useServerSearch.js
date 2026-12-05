import { computed, ref } from 'vue'
import { getRegionDisplayName } from '@/utils/geo'

export const searchKeywords = ['iepl', 'nat', 'cn', 'hk', 'jp', 'sg', 'us']

/**
 * Filters servers by region display name or any string field (excluding `*_detail`).
 */
export function useServerSearch (viewData, locale) {
  const search = ref('')

  const filteredViewData = computed(() => {
    if (!search.value) {
      return viewData.value
    }
    const searchTerm = search.value.toLowerCase()
    return viewData.value.filter(item => {
      if (item.location) {
        const regionName = getRegionDisplayName(item.location, locale.value || 'zhHans').toLowerCase()
        if (regionName.includes(searchTerm)) {
          return true
        }
      }
      for (const key in item) {
        if (key.endsWith('_detail')) {
          continue
        }
        if (item[key] !== null && item[key] !== undefined && typeof item[key] === 'string') {
          const value = String(item[key]).toLowerCase()
          if (value.includes(searchTerm)) {
            return true
          }
        }
      }
      return false
    })
  })

  return { search, filteredViewData }
}
