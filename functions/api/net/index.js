import { executeGreptimeQueries, jsonResponse, mergeByHost, NET_DEVICE_FILTER } from '../../utils'

export async function onRequest ({ request, env }) {
  if (request.method === 'GET') {
    try {
      const buildNetRateSql = table => `
WITH ranked AS (
  SELECT
    host,
    device,
    greptime_value AS val,
    EXTRACT(EPOCH FROM greptime_timestamp) AS ts_sec,
    ROW_NUMBER() OVER (PARTITION BY host, device ORDER BY greptime_timestamp DESC) AS rn
  FROM ${table}
  WHERE greptime_timestamp >= now() - INTERVAL '10 seconds'
    AND ${NET_DEVICE_FILTER}
),
rates AS (
  SELECT
    cur.host,
    CASE
      WHEN cur.ts_sec > prev.ts_sec AND cur.val >= prev.val
      THEN (cur.val - prev.val) / (cur.ts_sec - prev.ts_sec)
      ELSE 0.0
    END AS rate
  FROM ranked cur
  JOIN ranked prev
    ON cur.host = prev.host
    AND cur.device = prev.device
    AND cur.rn = 1
    AND prev.rn = 2
)
SELECT
  host,
  SUM(rate) AS total_rate
FROM rates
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
            entry.bytes_recv = Number(row.total_rate) || 0
          },
        },
        {
          rows: sentRows,
          apply: (entry, row) => {
            entry.bytes_sent = Number(row.total_rate) || 0
          },
        },
      ], () => ({
        bytes_recv: 0,
        bytes_sent: 0,
      }))

      return jsonResponse(result)
    } catch {
      return new Response('Internal Server Error', { status: 500 })
    }
  }
  return new Response('Method Not Allowed', { status: 405 })
}
