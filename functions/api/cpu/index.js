import { queryInflux } from '../../utils'

export async function onRequest ({ request, env }) {
  if (request.method === 'GET') {
    try {
      const influxQl = `
union(
  tables: [
    from(bucket: "server")
      |> range(start: -10s)
      |> filter(fn: (r) => r["_measurement"] == "cpu")
      |> filter(fn: (r) =>
        r["_field"] == "usage_steal" or
        r["_field"] == "usage_system" or
        r["_field"] == "usage_user"
      )
      |> filter(fn: (r) => r["cpu"] == "cpu-total"),
    from(bucket: "server")
      |> range(start: -10s)
      |> filter(fn: (r) => r["_measurement"] == "system")
      |> filter(fn: (r) =>
        r["_field"] == "uptime" or
        r["_field"] == "load1" or
        r["_field"] == "load5" or
        r["_field"] == "load15" or
        r["_field"] == "n_cpus"
      )
  ]
)
  |> group(columns: ["_field", "host"])
  |> last()
  |> pivot(rowKey: ["host"], columnKey: ["_field"], valueColumn: "_value")
  |> fill(column: "usage_system", value: 0.0)
  |> fill(column: "usage_user", value: 0.0)
  |> fill(column: "usage_steal", value: 0.0)
  |> fill(column: "uptime", value: 0)
  |> fill(column: "load1", value: 0.0)
  |> fill(column: "load5", value: 0.0)
  |> fill(column: "load15", value: 0.0)
  |> fill(column: "n_cpus", value: 0)
  |> keep(columns: ["host", "usage_system", "usage_user", "usage_steal", "uptime", "load1", "load5", "load15", "n_cpus"])
`
      return await queryInflux(env, influxQl)
    } catch {
      return new Response('Internal Server Error', { status: 500 })
    }
  }
  return new Response('Method Not Allowed', { status: 405 })
}
