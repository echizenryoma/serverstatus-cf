import { queryInflux } from '../../utils'

export async function onRequest ({ request, env }) {
  if (request.method === 'GET') {
    try {
      const influxQl = `
from(bucket: "server")
  |> range(start: -60s)
  |> filter(fn: (r) => r["_measurement"] == "info")
  |> last()
  |> pivot(rowKey:["host"], columnKey: ["_field"], valueColumn: "_value")
  |> fill(column: "loc", value: "")
  |> fill(column: "have_ipv4", value: "no")
  |> fill(column: "have_ipv6", value: "no")
  |> fill(column: "up_mbps", value: 0)
  |> fill(column: "down_mbps", value: 0)
  |> fill(column: "cpu", value: "")
  |> fill(column: "kernel", value: "")
  |> fill(column: "traffic_quota_gb", value: 0.0)
  |> fill(column: "os", value: "")
  |> keep(columns: ["host", "loc", "have_ipv4", "have_ipv6", "up_mbps", "down_mbps", "cpu", "kernel", "traffic_quota_gb", "os"])
`
      return await queryInflux(env, influxQl)
    } catch {
      return new Response('Internal Server Error', { status: 500 })
    }
  }
  return new Response('Method Not Allowed', { status: 405 })
}
