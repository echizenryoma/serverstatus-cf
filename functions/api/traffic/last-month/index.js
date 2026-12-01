import { jsonResponse } from '../../../utils'
import { queryTrafficTotals } from '../utils'

export async function onRequest ({ request, env }) {
  if (request.method === 'GET') {
    try {
      const now = new Date()

      const stop = new Date(now)
      stop.setUTCHours(0, 5, 0, 0)
      stop.setUTCDate(1)
      if (now < stop) {
        stop.setUTCMonth(stop.getUTCMonth() - 1)
      }
      const start = new Date(stop)
      start.setUTCHours(0, 0, 0, 0)

      const result = await queryTrafficTotals(env, {
        start,
        stop,
        order: 'ASC',
        db: 'server_history',
      })
      return jsonResponse(result)
    } catch {
      return new Response('Internal Server Error', { status: 500 })
    }
  }
  return new Response('Method Not Allowed', { status: 405 })
}
