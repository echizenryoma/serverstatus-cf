import { executeGreptimeQueries, mergeByHost, NET_DEVICE_FILTER } from '../../utils'

export async function queryTrafficTotals (env, { window = '15 seconds', start = null, stop = null, order = 'DESC', db = null } = {}) {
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
  ], db)

  return mergeByHost([
    {
      rows: recvRows,
      apply: (entry, row) => {
        if (row.total_bytes !== null && row.total_bytes !== undefined) {
          entry.bytes_recv = Number(row.total_bytes)
        }
      },
    },
    {
      rows: sentRows,
      apply: (entry, row) => {
        if (row.total_bytes !== null && row.total_bytes !== undefined) {
          entry.bytes_sent = Number(row.total_bytes)
        }
      },
    },
  ])
}
