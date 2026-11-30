import { executeGreptimeQueries, jsonResponse, mergeByHost } from '../../utils'

export async function onRequest ({ request, env }) {
  if (request.method === 'GET') {
    try {
      const metaSql = `
SELECT
  host,
  loc,
  have_ipv4,
  have_ipv6,
  up_mbps,
  down_mbps,
  cpu,
  traffic_quota_gb,
  os
FROM (
  SELECT
    host,
    loc,
    have_ipv4,
    have_ipv6,
    up_mbps,
    down_mbps,
    cpu,
    traffic_quota_gb,
    os,
    ROW_NUMBER() OVER (PARTITION BY host ORDER BY scrape_timestamp DESC) AS rn
  FROM meta
  WHERE scrape_timestamp >= now() - INTERVAL '60 seconds'
) t
WHERE rn = 1
`
      const unameSql = `
SELECT host, kernel
FROM (
  SELECT
    host,
    release AS kernel,
    ROW_NUMBER() OVER (PARTITION BY host ORDER BY greptime_timestamp DESC) AS rn
  FROM node_uname_info
  WHERE greptime_timestamp >= now() - INTERVAL '60 seconds'
) t
WHERE rn = 1
`

      const [metaRows, unameRows] = await executeGreptimeQueries(env, [metaSql, unameSql])

      const result = mergeByHost([
        {
          rows: metaRows,
          apply: (entry, row) => {
            entry.loc = row.loc || ''
            entry.have_ipv4 = row.have_ipv4 || 'no'
            entry.have_ipv6 = row.have_ipv6 || 'no'
            entry.up_mbps = Number(row.up_mbps) || 0
            entry.down_mbps = Number(row.down_mbps) || 0
            entry.cpu = row.cpu || ''
            entry.traffic_quota_gb = Number(row.traffic_quota_gb) || 0
            entry.os = row.os || ''
          },
        },
        {
          rows: unameRows,
          apply: (entry, row) => {
            entry.kernel = row.kernel || ''
          },
        },
      ], () => ({
        loc: '',
        have_ipv4: 'no',
        have_ipv6: 'no',
        up_mbps: 0,
        down_mbps: 0,
        cpu: '',
        kernel: '',
        traffic_quota_gb: 0,
        os: '',
      }))

      return jsonResponse(result)
    } catch {
      return new Response('Internal Server Error', { status: 500 })
    }
  }
  return new Response('Method Not Allowed', { status: 405 })
}
