import { executeGreptimeQueries, jsonResponse, mergeByHost, NET_DEVICE_FILTER } from '../../utils'

export async function onRequest({ request, env }) {
  if (request.method === 'GET') {
    try {
      const buildNetRateSql = table => `
WITH per_dev AS (
  SELECT
    host,
    device,
    GREATEST(0.0, MAX(greptime_value) - MIN(greptime_value)) AS delta_bytes,
    EXTRACT(EPOCH FROM (MAX(greptime_timestamp) - MIN(greptime_timestamp))) AS delta_sec
  FROM ${table}
  WHERE greptime_timestamp >= now() - INTERVAL '30 seconds'
    AND ${NET_DEVICE_FILTER}
  GROUP BY host, device
)
SELECT
  host,
  SUM(CASE WHEN delta_sec > 0 THEN delta_bytes / delta_sec ELSE 0.0 END) AS total_rate
FROM per_dev
GROUP BY host
`

      const [recvRows, sentRows] = await executeGreptimeQueries(env, [
        buildNetRateSql('node_network_receive_bytes_total'),
        buildNetRateSql('node_network_transmit_bytes_total'),
      ])

      const result = mergeByHost([
        {
          rows: recvRows,
          apply: (entry, row) => {
            if (row.total_rate !== null && row.total_rate !== undefined) {
              entry.bytes_recv = Number(row.total_rate)
            }
          },
        },
        {
          rows: sentRows,
          apply: (entry, row) => {
            if (row.total_rate !== null && row.total_rate !== undefined) {
              entry.bytes_sent = Number(row.total_rate)
            }
          },
        },
      ])

      return jsonResponse(result)
    } catch {
      return new Response('Internal Server Error', { status: 500 })
    }
  }
  return new Response('Method Not Allowed', { status: 405 })
}
