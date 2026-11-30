import { executeGreptimeQueries, jsonResponse, latestByHostSql, mergeByHost } from '../../utils'

export async function onRequest ({ request, env }) {
  if (request.method === 'GET') {
    try {
      const [totalRows, availRows, swapTotalRows, swapFreeRows] = await executeGreptimeQueries(env, [
        latestByHostSql('node_memory_MemTotal_bytes'),
        latestByHostSql('node_memory_MemAvailable_bytes'),
        latestByHostSql('node_memory_SwapTotal_bytes'),
        latestByHostSql('node_memory_SwapFree_bytes'),
      ])

      const result = mergeByHost([
        {
          rows: totalRows,
          apply: (entry, row) => {
            if (row.value !== null && row.value !== undefined) {
              entry.total = Number(row.value)
            }
          },
        },
        {
          rows: availRows,
          apply: (entry, row) => {
            if (row.value !== null && row.value !== undefined) {
              entry._available = Number(row.value)
            }
          },
        },
        {
          rows: swapTotalRows,
          apply: (entry, row) => {
            if (row.value !== null && row.value !== undefined) {
              entry.swap_total = Number(row.value)
            }
          },
        },
        {
          rows: swapFreeRows,
          apply: (entry, row) => {
            if (row.value !== null && row.value !== undefined) {
              entry.swap_free = Number(row.value)
            }
          },
        },
      ]).map(({ _available, ...entry }) => {
        if (entry.total !== undefined && _available !== undefined) {
          entry.used = Math.max(0, entry.total - _available)
        }
        return entry
      })

      return jsonResponse(result)
    } catch {
      return new Response('Internal Server Error', { status: 500 })
    }
  }
  return new Response('Method Not Allowed', { status: 405 })
}
