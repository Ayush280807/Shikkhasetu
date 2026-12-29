# Load testing

**State on 29 December 2026:** up to 200 students at once were tested on the development computer, without an error. The test with 500, 1,000 and 2,000 students is written and works, but it has **not been run**, because it needs a second Supabase project. So nobody knows how many students the platform can serve at once. The [scalability plan](SCALABILITY_PLAN.md) has an estimate.

| What                                                              | State                                                            |
| ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| Every request of the load test works                              | Tested on the development computer, also on GitHub for each push |
| Work that each page gives the database, with 2,000 students in it | Measured on the development computer, see below                  |
| 500, 1,000 and 2,000 students at once, one hour, bursts           | **Not run.** Blocked: a staging project is missing               |
| Real AI under load                                                | **Not run.** Blocked: the AI key is missing                      |

**Never run a load test against the published website either.** The rules of Vercel's free plan forbid it.

**Never run a load test against the real project.** It can lock out real students, use up the monthly limits and mix invented people into real figures. The program refuses the project in `.env.local` and the published website.

## The plans

`npm run test:load -- <plan>`. Every invented student has an account, logs in, opens one part after the other and pauses 3 to 12 seconds between them, as a person does.

| Plan        | Students at once                   | Time          | Question that it answers                                               |
| ----------- | ---------------------------------- | ------------- | ---------------------------------------------------------------------- |
| `try`       | 3, then 12, on your own computer   | Half a minute | Does every request work? Runs without any settings                     |
| `local`     | 50, 100, 200, on your own computer | 3 minutes     | Do whole classes get right answers at once? The same, without settings |
| `normal`    | 100, then 500                      | 11 minutes    | Is an ordinary busy hour fast enough?                                  |
| `high`      | 250, then 1,000                    | 12 minutes    | And the evening before an examination?                                 |
| `stress`    | 500, 1,000, 2,000                  | 13 minutes    | Where does it break, and how?                                          |
| `burst`     | 100, suddenly 1,000, then 100      | 8 minutes     | Does it recover by itself after a rush?                                |
| `endurance` | 500                                | 61 minutes    | Does it become slower with time?                                       |

These are targets of the tests and not promises.

What the students do: log in, dashboard (22 of 100 visits), AI tutor (16), question papers (12), search (10), syllabus (10), a new mock test with handing in and results (10), news (10), notifications (8), adding a question paper with pictures and following how it is read (2).

A **pretend AI** answers in the format of the real one, with realistic pauses. So a broad test costs nothing. What it cannot show is the speed and the limits of the real service. Test these separately, with a few requests and a fixed budget.

The report shows for each phase and each part: requests, requests in a second, average, median, 95%, 99%, the slowest, refused by a limit, errors and answers that came too late. It is saved in `node_modules/.cache/load-<plan>.json`. At the end the program deletes its students.

## How to run it on a staging project

1. Create a second Supabase project, only for tests, **in an organization of its own**. The limits of the free plan count for all projects of an organization together, and exceeding them stops all of them. So a test in the same organization could close the real platform. The free plan allows two active projects. For the real answer the project should have the same size as the one that students will use.
2. Apply the migrations and publish the functions there. See the [deployment guide](DEPLOYMENT_GUIDE.md).
3. **Only in this project:**
   - **Authentication > Sign In / Providers > Email:** turn off "Confirm email".
   - **Authentication > Rate Limits:** raise the limits for sign-ups, and for log-ins and refreshed sessions. All invented students come from one network address.
4. Put the pretend AI there. Replace `STAGING_REF` by the reference of the test project.

```powershell
node scripts/fake-ai.mjs
```

```powershell
npx supabase functions deploy fake-ai --no-verify-jwt --use-api --project-ref STAGING_REF
```

```powershell
npx supabase secrets set FAKE_AI=staging AI_COMPATIBLE_BASE_URL=https://STAGING_REF.supabase.co/functions/v1/fake-ai AI_COMPATIBLE_API_KEY=pretend --project-ref STAGING_REF
```

5. Raise the AI limits there in the SQL editor:

```sql
update public.ai_limits set per_minute = 100, per_day = 1000, per_month = 9000;
```

6. Run one plan after the other, and look at the reports of the project in between.

```powershell
$env:LOAD_URL = 'https://STAGING_REF.supabase.co'; $env:LOAD_KEY = 'STAGING_PUBLISHABLE_KEY'; $env:LOAD_CONFIRM = 'this is staging'
```

```powershell
npm run test:load -- normal
```

7. Remove the pretend AI from your computer. It must never reach the real project.

```powershell
node scripts/fake-ai.mjs remove
```

**What only Supabase can show:** processor, memory, connections, disk and slow queries, under **Reports** and **Query Performance** in the dashboard. Write them down next to the report of the program.

**Suggested limits for a good result:** fewer than 1 error in 200 requests, 95% of the ordinary requests under one second, the processor under 70%, and after a burst the old speed again within two minutes. The free plan allows 500,000 function calls and 5 GB of traffic a month. The complete set of plans can use up both, so begin with `normal`.

## Result: whole classes on one computer

On the development computer, 29 December 2026, with version 0.16. One program plays the database, the log-in, the backend and the pretend AI. The students read as slowly as people do. **The times say nothing about Supabase and Vercel.** They show that the answers stay right when many people use everything at once, and that the platform recovers.

| Phase             | Requests | Requests a second | Refused | Errors | Too slow | Dashboard, median | Work of one processor |
| ----------------- | -------- | ----------------- | ------- | ------ | -------- | ----------------- | --------------------- |
| 50 students       | 1,360    | 34.0              | 0       | 0      | 0        | 39 ms             | 49%                   |
| 100 students      | 2,515    | 62.9              | 0       | 0      | 0        | 48 ms             | 68%                   |
| 200 students      | 5,271    | 87.7              | 0       | 0      | 0        | 602 ms            | 96%                   |
| 50 students again | 1,016    | 33.9              | 0       | 0      | 0        | 33 ms             | 39%                   |

With 200 students the computer itself was the limit, so requests had to queue for about half a second. Afterwards it was fast again within seconds. The new check of the login, which runs with every request, caused no errors.

The short try of the same day: 1,922 requests, no errors.

## Result: the short try

On the development computer, 24 December 2026. One program plays the database, the log-in, the backend and the pretend AI on two processors. **The times say nothing about Supabase.** They show only that every request works, also when twelve students do everything at once without long pauses.

| Phase       | Requests | Requests a second | Refused | Errors | Too slow |
| ----------- | -------- | ----------------- | ------- | ------ | -------- |
| 3 students  | 298      | 37.2              | 0       | 0      | 0        |
| 12 students | 1813     | 90.4              | 0       | 0      | 0        |

With 12 students, in milliseconds:

| Part                         | Average | Median | 95% | 99% |
| ---------------------------- | ------- | ------ | --- | --- |
| 1 log-in                     | 72      | 67     | 144 | 144 |
| 1 opening the website        | 90      | 87     | 162 | 163 |
| 2 dashboard                  | 97      | 86     | 201 | 273 |
| 3 search                     | 91      | 76     | 182 | 258 |
| 4 syllabus                   | 65      | 50     | 194 | 248 |
| 5 question papers            | 74      | 72     | 178 | 214 |
| 6 adding a paper             | 70      | 63     | 127 | 127 |
| 6 adding a paper, picture    | 92      | 96     | 106 | 106 |
| 7 looking at the paper       | 83      | 78     | 143 | 143 |
| 7 reading and 8 sorting (AI) | 179     | 181    | 227 | 227 |
| 9 mock test                  | 80      | 67     | 161 | 257 |
| 9 new mock test (AI)         | 183     | 177    | 270 | 345 |
| 10 handing in                | 74      | 76     | 137 | 147 |
| 11 results                   | 67      | 55     | 148 | 232 |
| 12 news                      | 75      | 64     | 173 | 252 |
| 13 notifications             | 68      | 63     | 145 | 196 |
| 14 AI tutor, first word      | 187     | 182    | 252 | 265 |
| 14 AI tutor, whole answer    | 323     | 327    | 474 | 506 |
| 14 conversation              | 59      | 50     | 138 | 142 |
| smallest request             | 72      | 71     | 135 | 150 |

## Result: work for each page

`npm run test:pages` fills the test database with invented records, opens the pages of the real website in a real browser, and repeats every request to measure it.

**2,000 students, 837,546 records, 275 MB.** Time of the database for all requests of one page, opened for the first time, before and after the improvements of this version:

| Page                               | Requests | Before       | Now          |
| ---------------------------------- | -------- | ------------ | ------------ |
| Student: dashboard                 | 9        | 303 ms       | 70 ms        |
| Student: university news           | 12       | 140 ms       | 82 ms        |
| Student: question papers           | 16       | 90 ms        | 103 ms       |
| Student: all 19 other pages        | 6 to 16  | 34 to 112 ms | 39 to 104 ms |
| Teacher: first page                | 8        | 125 ms       | 33 ms        |
| Teacher: all 4 other pages         | 6 to 8   | 25 to 38 ms  | 25 to 34 ms  |
| Administration: first page         | 14       | 1,667 ms     | 1,080 ms     |
| Administration: use of the AI      | 6        | 252 ms       | 197 ms       |
| Administration: all 13 other pages | 6 to 9   | 23 to 54 ms  | 22 to 64 ms  |
| Owner: platform settings           | 6        | not measured | 370 ms       |
| Owner: AI settings, security       | 6 to 9   | not measured | 54 ms, 37 ms |

The same page differs by up to 20% from one run to the next, so small differences mean nothing.

What was found and changed:

| Found                                                                                      | Changed                                                 | Before | Now   |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------- | ------ | ----- |
| Access rules of classes and submitted work called a function for every record in the table | They ask once for the list of permitted classes         | 237 ms | 12 ms |
| The list of news joined every notice with all marks of the student                         | Only the notices of the page                            | 58 ms  | 12 ms |
| The next job was looked up among all waiting ones                                          | An index in the order in which the jobs run             | 56 ms  | 4 ms  |
| Every question to the AI added up all costs of the month again, while others had to wait   | A running total                                         | 52 ms  | 5 ms  |
| Searching the documents read the papers of all universities to find the student's own      | Finds the student's syllabus first, and then its papers | 52 ms  | 11 ms |

A test now fails when a rule of this kind is written again (`tests/database/speed.test.ts`). That the results are the same as before was compared for the dashboards, the news, the statistics and the papers of a syllabus.

The database of the tests runs inside Node.js and answers one request after the other. The times can be compared with each other, but not with those of a hosted project.
