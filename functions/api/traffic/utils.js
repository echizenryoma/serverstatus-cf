import { executeGreptimeQueries, mergeByHost, NET_DEVICE_FILTER } from '../../utils'

export async function queryTrafficTotals (env, { window = '15 seconds', start = null, stop = null, order = 'DESC' } = {}) {
  const timeFilter = start && stop
    ? `greptime_timestamp >= '${start.toISOString()}' AND greptime_timestamp < '${stop.toISOString()}'`
    : `greptime_timestamp >= now() - INTERVAL '${window}'`
  const aggFn = order === 'ASC' ? 'MIN' : 'MAX'

  const buildSql = table => `
SELECT
  host,
  SUM(val) AS total_bytes
FROM (
  SELECT
    host,
    device,
    ${aggFn}(greptime_value) AS val
  FROM ${table}
  WHERE ${timeFilter}
    AND ${NET_DEVICE_FILTER}
  GROUP BY host, device
) t
GROUP BY host
`

  const [recvRows, sentRows] = await executeGreptimeQueries(env, [
    buildSql('node_network_receive_bytes_total'),
    buildSql('node_network_transmit_bytes_total'),
  ])

  return mergeByHost([
    {
      rows: recvRows,
      apply: (entry, row) => {
        entry.bytes_recv = Number(row.total_bytes) || 0
      },
    },
    {
      rows: sentRows,
      apply: (entry, row) => {
        entry.bytes_sent = Number(row.total_bytes) || 0
      },
    },
  ], () => ({
    bytes_recv: 0,
    bytes_sent: 0,
  }))
}
