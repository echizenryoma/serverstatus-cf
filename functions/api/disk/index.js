import { executeGreptimeQueries, jsonResponse, mergeByHost } from '../../utils'

export async function onRequest ({ request, env }) {
  if (request.method === 'GET') {
    try {
      const buildDiskSql = table => `
SELECT
  host,
  SUM(val) AS total_bytes
FROM (
  SELECT
    host,
    device,
    greptime_value AS val,
    ROW_NUMBER() OVER (PARTITION BY host, device ORDER BY greptime_timestamp DESC, mountpoint ASC) AS rn
  FROM ${table}
  WHERE greptime_timestamp >= now() - INTERVAL '30 seconds'
    AND mountpoint IN ('/', '/data', '/host', '/host/data')
) t
WHERE rn = 1
GROUP BY host
`

      const [sizeRows, freeRows] = await executeGreptimeQueries(env, [
        buildDiskSql('node_filesystem_size_bytes'),
        buildDiskSql('node_filesystem_free_bytes'),
      ])

      const result = mergeByHost([
        {
          rows: sizeRows,
          apply: (entry, row) => {
            entry.total = Number(row.total_bytes) || 0
          },
        },
        {
          rows: freeRows,
          apply: (entry, row) => {
            entry._free = Number(row.total_bytes) || 0
          },
        },
      ], () => ({
        total: 0,
        _free: 0,
      })).map(({ _free, ...entry }) => ({
        ...entry,
        used: Math.max(0, entry.total - _free),
      }))

      return jsonResponse(result)
    } catch {
      return new Response('Internal Server Error', { status: 500 })
    }
  }
  return new Response('Method Not Allowed', { status: 405 })
}
