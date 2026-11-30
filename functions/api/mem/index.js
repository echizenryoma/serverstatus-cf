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
            entry.total = Number(row.value) || 0
          },
        },
        {
          rows: availRows,
          apply: (entry, row) => {
            entry._available = Number(row.value) || 0
          },
        },
        {
          rows: swapTotalRows,
          apply: (entry, row) => {
            entry.swap_total = Number(row.value) || 0
          },
        },
        {
          rows: swapFreeRows,
          apply: (entry, row) => {
            entry.swap_free = Number(row.value) || 0
          },
        },
      ], () => ({
        total: 0,
        _available: 0,
        swap_total: 0,
        swap_free: 0,
      })).map(({ _available, ...entry }) => ({
        ...entry,
        used: Math.max(0, entry.total - _available),
      }))

      return jsonResponse(result)
    } catch {
      return new Response('Internal Server Error', { status: 500 })
    }
  }
  return new Response('Method Not Allowed', { status: 405 })
}
