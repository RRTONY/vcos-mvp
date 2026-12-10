import type { Config } from '@netlify/functions'
import { isPacificHour } from '../../lib/pacific-time'
import { runJob } from '../../lib/job-alerts'

// Runs daily at 7 AM Pacific, all year: scheduled at both 14:00 and 15:00 UTC,
// and the hour that is not 7 AM Pacific skips.
export default async function handler() {
  if (!isPacificHour(7)) {
    return new Response('Not 7 AM Pacific, skipping.', { status: 200 })
  }
  return runJob('daily-report', async () => {
  const baseUrl = (process.env.NEXT_PUBLIC_URL ?? process.env.URL ?? '').replace(/\/$/, '')
  const secret = process.env.CRON_SECRET ?? ''

  if (!baseUrl || !secret) {
    console.error('[daily-report] Missing NEXT_PUBLIC_URL or CRON_SECRET')
    return new Response('Missing env vars', { status: 500 })
  }

  const res = await fetch(`${baseUrl}/api/reports/daily`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-cron-secret': secret,
    },
  })

  const data = await res.json().catch(() => ({}))
  console.log('[daily-report]', new Date().toISOString(), JSON.stringify(data))
  return new Response(JSON.stringify(data), { status: res.status })
  })
}

export const config: Config = {
  schedule: '0 14,15 * * *',  // 7 AM PDT or PST; the handler skips the other hour
}
