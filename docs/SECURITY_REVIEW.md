# Security review: version 0.12

**Date:** 24 December 2026. **Checked:** everything that was added for West Bengal, and again all older parts. The starting point was the [baseline](EXPANSION_BASELINE.md#security-baseline). The earlier findings are in the [audit of version 0.11](SECURITY_AUDIT.md).

**How:** every protection below has a test that tries to break it. The tests use the real database rules in a real PostgreSQL, the real backend functions and the real website. Supabase's hosting, the AI company and the websites of the universities are replaced by stand-ins.

**What this is not:** an independent review, a test of the published platform, or a promise that nothing is wrong. The people who built the project also checked it.

## Result

- No protection of the baseline became weaker. No access rule was opened to make a new part work.
- All release blockers of the request are covered by tests, and all these tests pass.
- Two mistakes in the new parts were found by these tests and corrected before anything was published. See below.

## Release blockers

| #   | Must be true                                                | How it is kept                                                                                                                                               | Test                                                                           |
| --- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| 1   | Protected tables have Row Level Security                    | All 63 tables have it, with 205 rules. **Admin > Security** names a table without it                                                                         | `isolation`: "has a decision for every table"                                  |
| 2   | No service key in the website                               | The key exists only in the backend. A search looks through all files, the built website and the whole Git history                                            | `npm run test:secrets`, also on GitHub                                         |
| 3   | No AI key in the website                                    | The same. The browser may contact only our own address, Supabase and the password check                                                                      | `npm run test:secrets`, `npm run test:browser`                                 |
| 4   | Nobody can give themselves a role                           | New accounts are students. Roles are given by checked functions, never by writing into the table                                                             | `security`, `owner`                                                            |
| 5   | No private data of students leaks                           | Ten kinds of people try to read, change and add records in every table, open every private file and call every function                                      | `isolation`: 53 tests                                                          |
| 6   | Teachers reach only permitted records                       | Only their classes, the work handed in there and their own questions                                                                                         | `security`, `isolation`                                                        |
| 7   | Approvals of academic records are closed to ordinary people | Only administrators change records. Verifying needs a named source, and an edit removes the mark                                                             | `academic`, `imports`                                                          |
| 8   | Every backend action checks who is asking                   | One entrance for all seven services checks the website, the log-in, the second step, the account and the number of requests. Then the action checks the role | `access`: 17 tests. The list of services is read from the folder               |
| 9   | Files stay private                                          | Three private stores. A path must have a fixed form inside the own folder                                                                                    | `isolation`: "opens only permitted files", `papers`                            |
| 10  | Administration is protected on the server                   | All functions of the team check the role in the database, also when somebody calls them directly                                                             | `admin`, `isolation`: "of the team refuse everyone with less rights"           |
| 11  | Errors and logs contain no secrets                          | People see a plain sentence. Technical reasons go only to administrators, without keys                                                                       | `pipeline`: "never talks about keys, connections or codes", `backend-security` |
| 12  | Sensitive actions can be traced                             | The activity log cannot be changed or deleted, not even by the server                                                                                        | `owner`: "cannot be changed by anyone, not even by the server"                 |

The names stand for files in `tests/database/` and `tests/ai/`.

## Reading official websites

| Danger                                          | Protection                                                                                                                                                                        |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Addresses from users                            | Only administrators can add a source, and only `https` addresses. Students cannot name an address anywhere                                                                        |
| Our own computer, private and reserved networks | The server looks up the name first and refuses private, reserved and disguised addresses, also inside IPv6. 45 of them are tested. If it cannot look up the name, it does not ask |
| Redirects                                       | Each step is checked like the first address, and must stay on the approved website                                                                                                |
| Very large or endless answers                   | Limits for size (3 MB), time (20 seconds) and the number of redirects (3)                                                                                                         |
| Instructions hidden in a page                   | Text of a page is only material. A summary by the AI is marked as such, and a person has to publish it                                                                            |
| The will of the website                         | `robots.txt` is read first and obeyed. One university forbids programs and one does not show its rules, so only a link is shown for them. Nothing passes a log-in or a CAPTCHA    |

**Remaining risk:** an attacker who controls the name server of an approved university could change the address between our check and our request. The certificate check of `https` then stops the request, because an internal computer has no certificate for that name.

## Attacks that were tried

| Attack                                             | Result                                                                                                                                      |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Without log-in, with a changed or an old token     | Refused by all services with 401                                                                                                            |
| Suspended account with a valid session             | Refused at once by the database and all services                                                                                            |
| Administrator without the second step              | Has the rights of an ordinary person                                                                                                        |
| Administrator makes themselves owner               | Not possible. Only the address in the server's settings gives this role                                                                     |
| Naming the records of others                       | Refused for conversations, tests, pictures, papers and own subjects                                                                         |
| A program disguised as a picture, PDF or recording | Refused, because the first bytes are checked and not the name. Files are never executed                                                     |
| Instructions in a paper, picture, page or question | They stay text. The AI has no tools and no access to other records, so it could reveal nothing                                              |
| Another student's shared paper                     | Belongs to nobody after sharing. The name of the student is not kept                                                                        |
| Endless requests                                   | 120 a minute to the backend, 300 changes a minute in the database, and smaller limits for everything that costs money or fills the database |

## Corrected during this review

| #   | What the tests found                                                                                                                       | Now                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| 1   | A student can now write down own subjects. A record of somebody else could point at such a subject, and its name could have become visible | The database refuses it in all four places                                        |
| 2   | The new count of changes would have refused every visitor, because visitors may not use that part of the database                          | Found before it was used. The tests now take the same steps as Supabase's web API |

New in this version: besides the limits for single actions there is one for all requests of a person together.

## Limits against overuse

| What                        | Limit for one person                                                                                       | Who can change it                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Log-in and renewing it      | 150 in 5 minutes for one network address, 30 at once. New accounts: 30 in 5 minutes                        | Owner, in Supabase                          |
| Questions to the AI         | 4 a minute, 20 a day, 300 a month, and a monthly budget for the whole platform                             | Owner, in the AI settings                   |
| Voice                       | 6 recordings a minute, 60 a day, 20 minutes of speech a day                                                | In the database                             |
| Question papers             | 12 papers and 48 pages to be read a day, 4 MB for each picture                                             | Owner, on the settings page                 |
| Changes in the database     | 300 a minute. Fewer for conversations, tests, classes, reports and class codes                             | In the database                             |
| Requests to the backend     | 120 a minute                                                                                               | In the database                             |
| Searching                   | Long texts are cut, 60 results at most, and a time limit. Searching the documents counts as a question     | In the database                             |
| Notifications               | One for each notice and person. Followed universities: 20                                                  | Kinds of notifications: owner               |
| Administrators              | The same 300 changes a minute, 60 imports an hour. Exports come in parts                                   | In the database                             |
| Visitors without an account | Not counted, because no network address is stored. Each request is small and has a time limit of 3 seconds | Protection against floods: Supabase, Vercel |

## Not tested, or accepted

- **The published platform with this version.** After publishing, the checks in the [deployment guide](DEPLOYMENT_GUIDE.md) have to be done.
- **The timer, the lookup of names and the count of changes on Supabase itself.** They use documented functions, but only a hosted project can show them working. **Admin > Security** and **Admin > Background work** show whether they do.
- **Viruses.** Uploaded files are not searched for them. They are never executed, are private, and are opened only by the person who uploaded them, or by a reviewer after sharing.
- **Failed log-ins** appear only in Supabase's own log, not in the activity log.
- **After "log everyone out"**, an open page could keep working for up to an hour. Version 0.16 closed this: the login is checked with every request.
- **An independent security review** and a legal review of privacy have not been done.

## Before each release

```powershell
npm test
```

```powershell
npm run test:secrets
```

Then open **Admin > Security**. Every line has to be fine.
