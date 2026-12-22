# Load testing report

**Status: not run.** There is no staging project yet, so this project has no load test results. We do not know how many students it can serve at once.

## What is ready

`scripts/load-test.mjs` signs up test students, lets 1, then half, then all of them open the main pages repeatedly, and reports requests per second, the median, the 95% time and failures. It then deletes the students. It refuses to run without a confirmation, or against the project in `.env.local`. It never calls the AI.

The script itself was tried on 23 December 2026 against the test server on the development PC, with 6 students. It ran without failures. Those times say nothing about Supabase, so they are not reported as results.

## How to run it

1. Create a second free Supabase project for staging and apply the migrations and functions to it.
2. Turn off email confirmation **in staging only**. Supabase also limits sign-ups per hour for each address, so raise that limit there or start with few students.
3. Run:

```powershell
$env:LOAD_URL='https://YOUR_STAGING_REF.supabase.co'; $env:LOAD_KEY='YOUR_STAGING_PUBLISHABLE_KEY'; $env:LOAD_CONFIRM='this is staging'; node scripts/load-test.mjs 25 30
```

4. Increase slowly: 10, 25, 50. Stop when failures appear or 95% of requests take over a second. Write the plan, date, numbers and settings here.

## Expected limits to check

- Database connections and CPU on the smallest Supabase plan.
- AI requests are limited by the provider's own rate limits, and by our budget, long before the database is.
- Reserving an AI request uses one short lock for the whole platform. This keeps the budget exact, and should be measured above about 50 AI requests per second.
