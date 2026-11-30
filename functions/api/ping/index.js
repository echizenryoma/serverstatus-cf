import { executeGreptimeQueries, jsonResponse, mergeByHost } from '../../utils'

const TARGET_KEY_MAP = {
  'cd.ct.rdbg.net': 'ctv4',
  'cd.cm.rdbg.net': 'cmv4',
  'cd.cu.rdbg.net': 'cuv4',
  '6.cd.ct.rdbg.net': 'ctv6',
  '6.cd.cm.rdbg.net': 'cmv6',
  '6.cd.cu.rdbg.net': 'cuv6',
}

export async function onRequest ({ request, env }) {
  if (request.method === 'GET') {
    try {
      const rttSql = `
SELECT host, target, rtt_ms
FROM (
  SELECT
    host,
    target,
    greptime_value * 1000.0 AS rtt_ms,
    ROW_NUMBER() OVER (PARTITION BY host, target ORDER BY greptime_timestamp DESC) AS rn
  FROM ping_rtt_mean_seconds
  WHERE greptime_timestamp >= now() - INTERVAL '30 seconds'
) t
WHERE rn = 1
`
      const lossSql = `
SELECT
  host,
  target,
  AVG(greptime_value) * 100.0 AS loss_pct
FROM (
  SELECT
    host,
    target,
    greptime_value,
    ROW_NUMBER() OVER (PARTITION BY host, target ORDER BY greptime_timestamp DESC) AS rn
  FROM ping_loss_ratio
  WHERE greptime_timestamp >= now() - INTERVAL '5 minutes'
) t
WHERE rn <= 100
GROUP BY host, target
`

      const [rttRows, lossRows] = await executeGreptimeQueries(env, [rttSql, lossSql])

      const result = mergeByHost([
        {
          rows: rttRows,
          apply: (entry, row) => {
            const suffix = TARGET_KEY_MAP[row.target]
            if (suffix && row.rtt_ms !== null && row.rtt_ms !== undefined) {
              entry[`ping_${suffix}`] = Number(row.rtt_ms)
            }
          },
        },
        {
          rows: lossRows,
          apply: (entry, row) => {
            const suffix = TARGET_KEY_MAP[row.target]
            if (suffix && row.loss_pct !== null && row.loss_pct !== undefined) {
              const loss = Number(row.loss_pct)
              entry[`loss_${suffix}`] = loss
              if (loss >= 100 && (entry[`ping_${suffix}`] === undefined || entry[`ping_${suffix}`] === 0)) {
                entry[`ping_${suffix}`] = 500
              }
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
