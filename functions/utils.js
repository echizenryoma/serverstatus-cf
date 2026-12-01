const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Security-Policy-Report-Only': 'connect-src *',
}

export const NET_DEVICE_FILTER = '(device LIKE \'wan%\' OR device LIKE \'eth%\' OR device LIKE \'ens%\' OR device LIKE \'enp%\' OR device LIKE \'eno%\' OR device LIKE \'em%\')'

function getGreptimeEndpoint (env, dbName = null) {
  const rawHost = (env.GREPTIME_HOST || '').trim()
  if (!rawHost) {
    throw new Error('GREPTIME_HOST environment variable is not configured')
  }
  const baseUrl = rawHost.startsWith('http://') || rawHost.startsWith('https://')
    ? rawHost.replace(/\/+$/, '')
    : `https://${rawHost.replace(/\/+$/, '')}`
  const db = dbName || 'server'
  return `${baseUrl}/v1/sql?db=${encodeURIComponent(db)}`
}

function getAuthHeader (env) {
  if (env.GREPTIME_USER && env.GREPTIME_PASSWORD) {
    return `Basic ${btoa(`${env.GREPTIME_USER}:${env.GREPTIME_PASSWORD}`)}`
  }
  if (env.GREPTIME_TOKEN) {
    return env.GREPTIME_TOKEN.startsWith('Basic ') || env.GREPTIME_TOKEN.startsWith('Bearer ')
      ? env.GREPTIME_TOKEN
      : `Basic ${env.GREPTIME_TOKEN}`
  }
  return null
}

function recordsToObjects (records) {
  const columns = records?.schema?.column_schemas
  const rows = records?.rows
  if (!Array.isArray(columns) || !Array.isArray(rows)) {
    return []
  }

  return rows.map(row => {
    const obj = {}
    for (const [i, column] of columns.entries()) {
      obj[column.name] = row[i]
    }
    return obj
  })
}

export async function executeGreptimeSql (env, sql, db = null) {
  const headers = {
    'Content-Type': 'application/x-www-form-urlencoded',
  }
  const auth = getAuthHeader(env)
  if (auth) {
    headers.Authorization = auth
  }

  const response = await fetch(getGreptimeEndpoint(env, db), {
    method: 'POST',
    headers,
    body: new URLSearchParams({ sql }).toString(),
  })

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '')
    throw new Error(`GreptimeDB query failed: ${response.status} ${response.statusText}${errorBody ? ` - ${errorBody}` : ''}`)
  }

  const payload = await response.json()
  if (payload.code && payload.code !== 0) {
    throw new Error(`GreptimeDB error ${payload.code}: ${payload.error || 'Unknown error'}`)
  }

  const firstOutput = payload?.output?.[0]
  return recordsToObjects(firstOutput?.records)
}

export async function executeGreptimeQueries (env, queries, db = null) {
  const results = await Promise.allSettled(
    queries.map(sql => executeGreptimeSql(env, sql, db)),
  )
  const rejected = results.filter(result => result.status === 'rejected')
  for (const failure of rejected) {
    console.error('GreptimeDB query failed:', failure.reason)
  }
  if (rejected.length === results.length && rejected.length > 0) {
    throw rejected[0].reason
  }
  return results.map(result => (result.status === 'fulfilled' ? result.value : []))
}

export function jsonResponse (data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  })
}

export function latestByHostSql (table, valueExpr = 'greptime_value AS value', window = '15 seconds', extraWhere = '') {
  const whereClause = extraWhere ? ` AND ${extraWhere}` : ''
  return `
SELECT host, value
FROM (
  SELECT
    host,
    ${valueExpr},
    ROW_NUMBER() OVER (PARTITION BY host ORDER BY greptime_timestamp DESC) AS rn
  FROM "${table}"
  WHERE greptime_timestamp >= now() - INTERVAL '${window}'${whereClause}
) t
WHERE rn = 1
`
}

export function mergeByHost (datasets, createDefault = () => ({})) {
  const hostMap = new Map()
  const ensureHost = host => {
    if (!hostMap.has(host)) {
      hostMap.set(host, { host, ...createDefault() })
    }
    return hostMap.get(host)
  }

  for (const { rows, apply } of datasets) {
    for (const row of rows) {
      if (!row?.host) {
        continue
      }
      apply(ensureHost(row.host), row)
    }
  }

  return Array.from(hostMap.values())
}
