import { jsonResponse } from '../../utils'
import { queryTrafficTotals } from './utils'

export async function onRequest ({ request, env }) {
  if (request.method === 'GET') {
    try {
      const result = await queryTrafficTotals(env, { window: '30 seconds', order: 'DESC' })
      return jsonResponse(result)
    } catch {
      return new Response('Internal Server Error', { status: 500 })
    }
  }
  return new Response('Method Not Allowed', { status: 405 })
}
