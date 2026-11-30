import { executeGreptimeQueries, jsonResponse, latestByHostSql, mergeByHost } from '../../utils'

export async function onRequest ({ request, env }) {
  if (request.method === 'GET') {
    try {
      const cpuSql = `
WITH per_core_mode AS (
  SELECT
    host,
    cpu,
    mode,
    GREATEST(0.0, MAX(greptime_value) - MIN(greptime_value)) AS delta
  FROM node_cpu_seconds_total
  WHERE greptime_timestamp >= now() - INTERVAL '5 seconds'
  GROUP BY host, cpu, mode
),
totals AS (
  SELECT
    host,
    COUNT(DISTINCT cpu) AS n_cpus,
    SUM(delta) AS total_delta,
    SUM(CASE WHEN mode = 'system' THEN delta ELSE 0.0 END) AS system_delta,
    SUM(CASE WHEN mode = 'user' THEN delta ELSE 0.0 END) AS user_delta,
    SUM(CASE WHEN mode = 'steal' THEN delta ELSE 0.0 END) AS steal_delta
  FROM per_core_mode
  GROUP BY host
)
SELECT
  host,
  n_cpus,
  CASE WHEN total_delta > 0 THEN system_delta / total_delta * 100.0 ELSE 0.0 END AS usage_system,
  CASE WHEN total_delta > 0 THEN user_delta / total_delta * 100.0 ELSE 0.0 END AS usage_user,
  CASE WHEN total_delta > 0 THEN steal_delta / total_delta * 100.0 ELSE 0.0 END AS usage_steal
FROM totals
`

      const load1Sql = latestByHostSql('node_load1')
      const load5Sql = latestByHostSql('node_load5')
      const load15Sql = latestByHostSql('node_load15')
      const uptimeSql = latestByHostSql(
        'node_boot_time_seconds',
        'GREATEST(0, CAST(to_unixtime(now()) - greptime_value AS BIGINT)) AS value',
      )

      const [cpuRows, load1Rows, load5Rows, load15Rows, uptimeRows] = await executeGreptimeQueries(env, [
        cpuSql,
        load1Sql,
        load5Sql,
        load15Sql,
        uptimeSql,
      ])

      const result = mergeByHost([
        {
          rows: cpuRows,
          apply: (entry, row) => {
            entry.usage_system = Number(row.usage_system) || 0
            entry.usage_user = Number(row.usage_user) || 0
            entry.usage_steal = Number(row.usage_steal) || 0
            entry.n_cpus = Number(row.n_cpus) || 0
          },
        },
        {
          rows: load1Rows,
          apply: (entry, row) => {
            entry.load1 = Number(row.value) || 0
          },
        },
        {
          rows: load5Rows,
          apply: (entry, row) => {
            entry.load5 = Number(row.value) || 0
          },
        },
        {
          rows: load15Rows,
          apply: (entry, row) => {
            entry.load15 = Number(row.value) || 0
          },
        },
        {
          rows: uptimeRows,
          apply: (entry, row) => {
            entry.uptime = Number(row.value) || 0
          },
        },
      ], () => ({
        usage_system: 0,
        usage_user: 0,
        usage_steal: 0,
        uptime: 0,
        load1: 0,
        load5: 0,
        load15: 0,
        n_cpus: 0,
      }))

      return jsonResponse(result)
    } catch {
      return new Response('Internal Server Error', { status: 500 })
    }
  }
  return new Response('Method Not Allowed', { status: 405 })
}
