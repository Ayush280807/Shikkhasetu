# University news

How official notices reach the students they are meant for.

**State:** implemented and tested with stand-ins for the websites. **No website is being watched yet.** The regular look starts only when the new version is published and an administrator has opened the administration once. Until **Admin > News > Sources** shows a time next to a source, that source has not been read by the platform. Do not tell students that a university is checked daily before you see that time.

## What students see

- **News** shows notices for the own university, college, course and year of admission, newest first. Students can follow up to 20 other universities.
- Search, 15 kinds of notices such as examination, result or admission, and saved notices.
- Every notice names its university, its date, and whether it was compared with the original. One click opens the **original on the website of the university**.
- Notifications inside the website, also as one summary a day. Each kind can be switched off. Email and push messages are not offered, because they need an email service and keys that do not exist yet.

## Three states

| Label on the notice      | Meaning                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Verified official source | A reviewer compared it with the notice on the official website. Only possible for an address on that website |
| Admin approved           | Written or accepted by the team, without an official address                                                 |
| Awaiting verification    | Found automatically, not compared yet. Students see it only when an administrator allows this for the source |
| Outdated, rejected       | Kept for its history, or not shown at all                                                                    |

A notice that nobody has reviewed is hidden, unless its source may show it. A summary by the AI is marked as such, can be made only by a reviewer from the original page, and is never shown as an official text.

## Where the notices come from

The table `news_sources` holds **67 addresses for 61 of the 62 universities**. Each was opened once on 24 December 2026 with the program and the rules of the server:

- 55 can be read and the website allows it.
- 12 are only links that students open themselves. The websites of nine universities could not be read by a program: the page is empty without a browser, does not answer, or answers too slowly. One has no page with notices. Two do not allow programs (SKBU) or do not show their rules (Burdwan University).
- The website of Netaji Subhas Open University, and any other missing one, can be added by an administrator.

Some websites allow reading but no use of their texts by an AI. The server finds this in their rules, and then no summary is made.

## One look at a source

1. The timer in the database chooses sources whose time has come: usually once a day, 6 hours at the earliest. Two pages of one website are never read at the same time, and universities without students or followers here are left alone.
2. The server reads the website's rules for programs (`robots.txt`) once a day and obeys them. It says honestly who is asking.
3. It asks only whether the page has changed. If not, the look ends.
4. All links that can be notices are compared with those seen before. **Only new ones count.** At the first look, and after a website was rebuilt, only notices from the last 60 days are taken.
5. Title, date and kind come from the page itself. Without a date the notice has none. Tenders and job offers are left out.
6. Every look is written down with its result in `source_checks`. This is the proof for "checked daily".

A failed look is repeated later, first after two hours, then after longer times. After five failures the administrators are told. Old notices stay.

## Safety

The server can be sent only to approved `https` addresses in the public Internet. Every redirect is checked again, pages may have 3 MB, and a look ends after 20 seconds. The text of a page is never run and never followed. See the [security review](SECURITY_REVIEW.md#reading-official-websites).

## For reviewers and administrators

| Task                                                     | Where                                                                            |
| -------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Compare new notices, correct, publish, reject            | Admin > News                                                                     |
| Say for whom a notice is                                 | In the notice: college, course, years of admission. Empty means everyone         |
| Write a notice by hand                                   | Admin > News > Add a notice                                                      |
| Add, change, test or stop a source                       | Admin > News > Sources. "Try" shows what would be found, without saving anything |
| Decide who may publish, and what students are told about | The owner, on the settings page                                                  |

## Limits of this version

- Notices that appear only after a click, or inside pictures, are not found.
- Dates are read in the usual Indian forms. A wrong date on the website stays wrong here.
- Departments and colleges have hardly any sources of their own yet.
- Whether the server may look up names on Supabase itself is not documented. If it cannot, it uses a public name service, and without an answer it reads nothing. The first look after publishing shows it.

## Tests

`tests/ai/notices.test.ts` (addresses, robots, finding notices in the page forms that the universities use), `tests/ai/news.test.ts` (sources, reviews, notifications), and three journeys in a real browser.
