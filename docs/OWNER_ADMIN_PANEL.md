# Owner and administration

The control panel is at `/admin`. It opens with four key figures, the state of the system, and what is waiting: people first, then content. Every right is checked in the database or in the backend. The website only hides what somebody cannot use.

## Roles

| Role          | What it can do                                                                                                        | Who gives it                   |
| ------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Student       | Learn, practise, add question papers, join classes                                                                    | Everyone who registers         |
| Teacher       | Classes, own questions, quizzes, assignments. Sees only the work of the own classes                                   | An administrator approves them |
| Reviewer      | Corrects questions, reviews question papers and notices, answers reports about content                                | The owner or an administrator  |
| Administrator | Accounts, academic records, imports, documents, sources of news, background work, reports about people                | Only the owner                 |
| Owner         | Everything above, and the AI service, budgets, platform settings, the security page, the complete log, administrators | Only a secret of the server    |

- Nobody can choose or change their own role. New accounts are always students.
- The roles reviewer, administrator and owner give no rights until the person has logged in with a code from an authenticator app.
- Administrators cannot suspend, delete or change each other or the owner.
- No role can read the conversations of students with the tutor. Reports show only the reported text.

## Becoming the owner

1. Register on the website with your own email address and confirm it.
2. In Supabase, open **Edge Functions > Secrets** and add `OWNER_ADMIN_EMAIL` with that address.
3. On the website, open **Settings and privacy** and set up two-step verification.
4. Open `/admin` and enter the code. The server compares the confirmed address of the account with the secret and gives the role.

The first account is not the owner by itself, and there is no page where somebody can ask for this role. The address is never sent to the browser of anybody else.

**To change the owner,** change the secret and let the new person open `/admin`. The former owner loses the role at that moment, but stays an administrator until the new owner removes that role.

**If you lose your authenticator app,** open **Authentication > Users** in Supabase, choose your account and remove its factor. Then set up a new one on the website.

**If you lose the email address,** set the secret to another confirmed account.

Whoever controls the Supabase project therefore controls the platform. Protect that login with two-step verification as well.

## Pages

| Page                                  | For           | What it does                                                                                             |
| ------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------- |
| Overview                              | Reviewer      | Work that waits, numbers counted from the records, use in 24 hours, 7 and 30 days, state of the system   |
| Users and roles, Teacher applications | Administrator | Search, filter, suspend, log out, roles, AI limit for one person, history of an account                  |
| All classes                           | Administrator | Which classes exist and who teaches them                                                                 |
| Academic structure                    | Administrator | Universities, colleges, courses, syllabus versions, subjects, topics, examination patterns, verification |
| Import and export                     | Administrator | CSV or JSON with a preview, undo, and downloads with the same columns                                    |
| Documents, Question bank              | Administrator | Documents the tutor can cite, questions for practice, download as CSV                                    |
| University news                       | Reviewer      | Compare collected notices with their originals, publish, archive. Official pages: administrators         |
| Question papers, Important questions  | Reviewer      | Review shared papers, correct questions, find duplicates                                                 |
| Reports                               | Reviewer      | Reports about answers and questions. Reports about people: only administrators                           |
| AI settings and budget                | Owner         | Models, limits, budgets, prices, switches for each feature, tests of the models                          |
| AI usage                              | Administrator | Requests, tokens, estimated cost, failures by model and purpose                                          |
| Platform settings                     | Owner         | See below                                                                                                |
| Security                              | Owner         | Looks at the real state of the database: access rules, private files, passwords, two-step verification   |
| Background work                       | Administrator | What waits, what failed and why, another try                                                             |
| Activity log                          | Reviewer      | The owner sees every entry, others only their own. Search, filters, download as CSV                      |

## Platform settings

| Setting              | Effect                                                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| New accounts         | Off: nobody can register. Everyone else can log in                                                                |
| Teacher applications | Off: nobody new can apply                                                                                         |
| Maintenance          | Closes the website for everyone except the team, at once, with a text from you                                    |
| Parts of the website | PYQ analysis, practice and tests, classes and teacher tools, university news. Closed parts stay open for the team |
| Limits for a student | Question papers and pages a day, papers and pictures kept                                                         |
| Languages of the AI  | Bengali and Hindi. English is always offered                                                                      |
| Notifications        | Which kinds the platform sends at all. Each person chooses among them                                             |
| Publishing news      | Reviewers and administrators, only administrators, or only the owner                                              |
| Notice for everyone  | A line at the top of every signed-in page                                                                         |
| Log everyone out     | Ends every login except the owner's                                                                               |

The database enforces these settings, so a changed or old page cannot avoid them.

What they do **not** do:

- The public pages stay online during maintenance: the home page, the universities and the important questions. They are finished files without personal data.
- After "Log everyone out", pages that are already open are refused with their next request. The same is true for a suspended account.

## In an emergency

These are the quickest switches. The complete steps for a leaked key, a stolen account or visible data are in [what to do when something goes wrong](INCIDENT_RESPONSE.md).

| Problem                                    | What to do                                                                                                           |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| The AI writes nonsense or costs too much   | Overview > **AI features** off. Everything else keeps working, and the tutor helps with questions from the bank      |
| One part has a problem                     | Platform settings > switch that part off                                                                             |
| Something is badly wrong                   | Overview > **Close the website**                                                                                     |
| A password was stolen                      | Users > the account > **Suspend** or **Log out all devices**. For everyone: Platform settings > **Log everyone out** |
| The owner cannot log in during maintenance | Supabase > **SQL Editor**: `update public.platform_settings set maintenance = false;`                                |

Login, access rules and the activity log cannot be switched off anywhere in the administration.

## Activity log

Each entry holds who, what, on which record, when, the outcome, and a few details. It covers roles, suspensions, deleted accounts, visits of the administration, academic records, imports and exports, documents, questions, papers, notices, sources, AI settings, limits, platform settings and refused attempts that reach the backend.

- Nobody can change or delete an entry, not even the owner. Triggers in the database refuse it.
- It never holds passwords, codes, keys, or what students write.
- An attempt that the database itself refuses undoes everything it did, including a log entry. Those appear only in Supabase under **Logs > Postgres**. Failed logins appear under **Logs > Auth**.
