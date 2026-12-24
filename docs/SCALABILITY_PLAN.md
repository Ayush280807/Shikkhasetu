# Scalability plan

What limits the number of students, in which order, and what to do about it.

**Read this first:** the capacity for 500, 1,000 or 2,000 students at once has **not been measured**. That needs a second project, see [load testing](LOAD_TESTING.md). The numbers under "Estimate" are calculated from measurements on a development computer. All prices and limits were read in the official documents on 24 December 2026 and can change.

## The short answer

With the free plans, the platform is good for a pilot with one or a few classes. **The AI is the first limit:** the free service answers about 200 to 300 questions a day for all students together. After that the students get prepared answers, important questions and everything that needs no AI, but no new answers.

For 500 and more students at once, a paid database, a paid AI service with a budget, and an email service are necessary. The program itself does not have to be rebuilt.

## The limits, in the order in which they will be reached

| #   | What                        | Limit now                                                                                                                                   | What happens then                                                                   | What to do                                                                                                  |
| --- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 1   | AI answers                  | Groq, free: for each model 10 requests a minute, 100 a day, 8,000 tokens a minute, 200,000 a day. Three models are used one after the other | Students get an answer from the library of questions, or are told when to ask again | Pay for use, with the monthly budget as a brake: about $1.30 for 1,000 questions                            |
| 2   | Emails for new accounts     | Supabase's own sender: 2 an hour, and only to members of the project. Gmail: 500 a day                                                      | New students get no confirmation                                                    | Gmail for the pilot. An email service with an own domain for more                                           |
| 3   | Log-ins from one network    | 150 in five minutes for one network address, 30 at once. New accounts: 30 in five minutes                                                   | A class in one computer room has to wait                                            | Raise it before such a day: Supabase > Authentication > Rate Limits                                         |
| 4   | Pictures of question papers | Supabase, free: 1 GB for all files. That is about 2,000 photographed pages of half a megabyte                                               | See below                                                                           | Shorter storage time on the settings page, or the paid plan with 100 GB                                     |
| 5   | Traffic of the database     | Supabase, free: 5 GB a month                                                                                                                | See below                                                                           | Paid plan: 250 GB                                                                                           |
| 6   | Size of the database        | Supabase, free: 500 MB. A student with 60 stored messages and requests needs about 0.13 MB                                                  | See below                                                                           | Paid plan: 8 GB, and more for a price                                                                       |
| 7   | Processor of the database   | Supabase, free: a small shared one                                                                                                          | Everything becomes slow at the same time                                            | See the estimate                                                                                            |
| 8   | Backend functions           | Supabase, free: 500,000 calls a month                                                                                                       | See below                                                                           | Paid plan: 2 million                                                                                        |
| 9   | Website                     | Vercel, free: 100 GB and 1 million requests a month. A first visit needs 0.2 MB                                                             | The website can be paused for up to 30 days                                         | The free plan is **only for personal, non-commercial use**. Change the plan before the platform earns money |

**When a limit of Supabase's free plan is exceeded** (4, 5, 6 and 8), Supabase writes an email and gives some time once. After that **every request is refused** until the next month or a paid plan. The limits count for all projects of an organization together. So a second project for tests belongs into an organization of its own.

The free database is also **stopped after a week without use and has no backups**. That alone is a reason for the paid plan as soon as real students depend on it.

Vercel's terms also allow it to use what is uploaded on the free plan for training its AI. On Vercel there are only the public pages and the program, whose code is public anyway. No data of students passes through it.

## Estimate

**Measured** on the development computer, with 2,000 invented students and 837,000 records: one page of a student needs on average 9 requests, 63 ms of the database's time and 13 kB. That is the average over the pages, in the shares of the load test, when every page is opened new. Moving around inside the website needs less. Saving something was not part of this measurement, so 5 ms are added.

**Assumed:** students spend their time as in the load test. The database may be busy for 60% of the time, so that it can take a rush. Its processors are as fast as the test computer. Ordinary PostgreSQL is probably faster than the one inside the tests, so this should be on the safe side.

| Students at once | They do what                                          | Pages a second | Processors needed | Smallest size at Supabase that has them |
| ---------------- | ----------------------------------------------------- | -------------- | ----------------- | --------------------------------------- |
| 500              | Study: a new page every 40 seconds                    | 13             | 1.4               | Large, $110 a month                     |
| 1,000            | the same                                              | 25             | 2.8               | XL, $210                                |
| 2,000            | the same                                              | 50             | 5.7               | 2XL, $410                               |
| 500              | Click without reading, as in the load test: 8 seconds | 63             | 7.1               | 2XL, $410                               |
| 1,000            | the same                                              | 125            | 14                | 4XL, $960                               |
| 2,000            | the same                                              | 250            | 28                | 8XL, $1,870                             |

**These are calculations and not promises.** The load test decides. An hour of study needs about 1 MB from the database, so the free 5 GB are enough for about 4,500 hours a month.

Someone who studies stays on a page much longer than the invented students of the load test. So the `normal` plan with 500 of them is about the work of 2,500 real ones.

Supabase's sizes: Small ($15 a month, shared), Medium ($60, shared), Large ($110, two processors of its own), XL ($210, four), 2XL ($410, eight). The paid plan costs $25 a month and includes $10 for the size. Shared processors can be slowed down when others need them, so they are not in the table.

**The AI needs a calculation of its own.** One question is about 2,200 tokens for the model (instructions, syllabus and conversation) and 800 tokens for the answer. Paid, Groq allows 1,000 requests and 250,000 tokens a minute for each model. That is about 80 questions a minute, or 160 with the second model:

| Students at once | One question every five minutes | Enough?                                          | Cost for one hour |
| ---------------- | ------------------------------- | ------------------------------------------------ | ----------------- |
| 500              | 100 a minute                    | Yes, with both models                            | $8                |
| 1,000            | 200 a minute                    | Only after asking Groq for higher limits         | $16               |
| 2,000            | 400 a minute                    | Only after asking Groq, or with a second service | $31               |

The limits for each student (20 questions a day) and the monthly budget keep the cost in hand. When the budget is used up, the AI stops and everything else goes on.

## What the program already does

| Rule                                               | Where                                                                                                                           |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Long lists come in pages, filtered by the database | All lists. No request returns more than 1,000 rows                                                                              |
| Each search uses an index                          | `tests/database/speed.test.ts` fails when a reference has none, or when an access rule calls a function for every single record |
| Totals are kept, not counted again                 | Costs of the AI, statistics of classes                                                                                          |
| Long work runs in the background                   | Reading papers, looking for news, sending notifications. Each job can be repeated, exists only once, and survives a crash       |
| Public pages need no database                      | 2,602 pages are made in advance and served by Vercel's network                                                                  |
| Nothing private is stored in a shared cache        | Only public pages are cached. Data of students goes straight from the database to the browser                                   |
| Connections are shared                             | The website and the backend talk to Supabase's API, which has its own pool. No part opens connections of its own                |
| Limits for each person and for everybody           | See the [security review](SECURITY_REVIEW.md#limits-against-overuse)                                                            |
| A pause for the AI service                         | After several failures it is left alone for a short time, and another model takes over                                          |

## Steps

| When                                              | What                                                                                                                          | Cost a month                 |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| **Now:** pilot with up to about 50 students       | AI key, Gmail as sender, free plans. Look at **Admin > AI usage** once a week                                                 | $0                           |
| **Before a class of real students depends on it** | Supabase Pro for daily backups and no stop after a week. Groq paid, with a budget                                             | $25 and the AI, such as $10  |
| **Before a college joins**                        | A staging project, and the plans `normal` and `burst`. An email service with an own domain. Vercel Pro if there is any income | About $20 more, and the size |
| **Before 500 students at once**                   | The plans `high`, `stress` and `endurance`. The size of the database that they show to be necessary                           | See the estimate             |
| **Before 2,000 students at once**                 | Higher limits at Groq or a second service. A copy of the database for the statistics of the administration                    | To be measured               |

**Improvements for later, only when a measurement asks for them:**

1. The statistics on the first page of the administration are counted each time. This takes half a second with 2,000 students and grows with every record. A table that is filled once an hour would make it independent of the size.
2. Opening the website needs five small requests for the account, the roles and the settings. One request could replace them.
3. Old activity logs, checks of sources and finished jobs could move to a cheaper place after a year.

## Warning signs

Look at these every week, and daily around examinations:

- **Admin > AI usage:** share of failed requests, and the budget.
- **Admin > Background work:** waiting jobs that become more every day.
- **Supabase > Reports:** processor above 70% for longer than ten minutes, storage and traffic above 80% of the plan.
- **Supabase > Query Performance:** a request that needs more than 200 ms on average.

## Sources

Read on 24 December 2026: [Groq, rate limits](https://console.groq.com/docs/rate-limits), [Groq, models and prices](https://console.groq.com/docs/models), [Supabase, prices](https://supabase.com/pricing), [Supabase, compute](https://supabase.com/docs/guides/platform/compute-and-disk), [Supabase, log-in limits](https://supabase.com/docs/guides/auth/rate-limits), [Supabase, function calls](https://supabase.com/docs/guides/platform/manage-your-usage/edge-function-invocations), [Supabase, fair use](https://supabase.com/docs/guides/platform/billing-faq), [Vercel, Hobby plan](https://vercel.com/docs/plans/hobby), [Vercel, terms](https://vercel.com/legal/terms), [Gmail, limits](https://support.google.com/mail/answer/22839).
