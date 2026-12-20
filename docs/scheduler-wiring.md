# Wiring an External Scheduler for Recurring Payroll

The secured trigger endpoint processes every due active Payroll Schedule. Correctness never depends on a specific scheduler platform: the same logic is reachable through **Run now** and **Simulate next period** in `/dashboard/schedules`.

## Endpoint

```http
POST /api/schedules/trigger
X-Scheduler-Secret: <scheduler.secret from .env or SCHEDULER_SECRET>
```

- Missing or invalid secrets return `401`; an unconfigured `scheduler.secret` returns `503`.
- Processing is idempotent per `(scheduleId, nextRunAt period)`: a unique `idempotency_key` row in `schedule_runs` prevents duplicate drafts when a retry re-submits the same period.
- Only `active` schedules with `nextRunAt <= now` are processed. Successful runs create a `submitted` Payroll Draft (never approved, locked, or funded) and advance `nextRunAt`; failed runs (inactive payee, missing KYC, FX unavailable, inactive trustline or insufficient treasury) record the failure reason in the run history and audit log.
- The scheduler secret is server-only and never exposed by `/api/config` or any browser response. Generate it locally into gitignored `.env` (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) and set the same value in the hosting environment.

## Option A: Vercel Cron

The committed `apps/web/vercel.json` includes daily Cron entries for both triggers (compatible with the Vercel Hobby plan). Vercel Cron expressions more frequent than daily require a Pro plan; on Hobby, add an external hourly scheduler if you need faster triggering. Adjust a cron entry in `apps/web/vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/schedules/trigger",
      "schedule": "0 12 * * *"
    }
  ]
}
```

Vercel Cron does not support custom headers directly; the endpoint also accepts `Authorization: Bearer <scheduler.secret>`. Alternatively route the cron to a thin function that forwards `X-Scheduler-Secret`.

## Option B: Supabase Scheduled Edge Function / `pg_cron`

Use a Supabase Scheduled Function (or `pg_cron` + `pg_net`) that calls the deployed endpoint with the `X-Scheduler-Secret` header from Supabase Vault secrets. Example Edge Function body:

```ts
Deno.serve(async () => {
  const response = await fetch(`${Deno.env.get("APP_BASE_URL")}/api/schedules/trigger`, {
    method: "POST",
    headers: { "X-Scheduler-Secret": Deno.env.get("SCHEDULER_SECRET") ?? "" },
  });
  return new Response(await response.text(), { status: response.status });
});
```

## Option C: Generic cron / systemd timer

```bash
*/15 * * * * curl -fsS -X POST \
  -H "X-Scheduler-Secret: $SCHEDULER_SECRET" \
  https://app.example.com/api/schedules/trigger
```

## Operational notes

- The trigger is safe to call concurrently because `schedule_runs.idempotency_key` is unique and the run advance is persisted. A raced caller returns `created: false` and the existing run.
- Reminders use the same shared secured-trigger helper and secret (`POST /api/reminders/trigger`).
- For offline demos and Playwright tests, use **Run now** / **Simulate next period**; no external scheduler is required.
