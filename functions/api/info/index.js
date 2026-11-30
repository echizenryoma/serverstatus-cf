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
            if (row.loc !== null && row.loc !== undefined) entry.loc = row.loc
            if (row.have_ipv4 !== null && row.have_ipv4 !== undefined) entry.have_ipv4 = row.have_ipv4
            if (row.have_ipv6 !== null && row.have_ipv6 !== undefined) entry.have_ipv6 = row.have_ipv6
            if (row.up_mbps !== null && row.up_mbps !== undefined) entry.up_mbps = Number(row.up_mbps)
            if (row.down_mbps !== null && row.down_mbps !== undefined) entry.down_mbps = Number(row.down_mbps)
            if (row.cpu !== null && row.cpu !== undefined) entry.cpu = row.cpu
            if (row.traffic_quota_gb !== null && row.traffic_quota_gb !== undefined) entry.traffic_quota_gb = Number(row.traffic_quota_gb)
            if (row.os !== null && row.os !== undefined) entry.os = row.os
          },
        },
        {
          rows: unameRows,
          apply: (entry, row) => {
            if (row.kernel !== null && row.kernel !== undefined) entry.kernel = row.kernel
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
