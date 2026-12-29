# What to do when something goes wrong

For the owner. Keep calm, and work from top to bottom. **First stop the damage, then look for the cause, then repair.**

## In every case

1. **Write down the time** and what you saw. Take screenshots. Do not write passwords or keys into these notes.
2. **Stop the damage** with the steps below. If you are not sure how bad it is, close the website: Admin > Overview > **Close the website**. Nothing is lost by this.
3. **Keep the traces.** Save **Admin > Activity log** and **Supabase > Logs** (Auth, Postgres, Edge Functions) at once. The free plan keeps Supabase's logs for one day only.
4. **Make a backup** of the state as it is: `npm run backup`. See [backup and recovery](BACKUP_AND_RECOVERY.md).
5. Find the cause and repair it. Then open the website again.
6. **Tell the people concerned**, honestly and in plain words: what happened, which data, what they should do. Ask a qualified person whether an authority has to be told as well. India's data protection rules can require this.
7. Write down what you changed, so that it does not happen again.

## A key became public

| Key                        | Where to make it worthless                      | Where the new one goes                                       |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------------------ |
| Groq or another AI service | https://console.groq.com/keys                   | Supabase > Edge Functions > Secrets, `AI_COMPATIBLE_API_KEY` |
| Secret key of Supabase     | Supabase > Project Settings > API Keys          | Nowhere. The functions get it by themselves                  |
| Password of the database   | Supabase > Database > Settings > Reset password | Your password manager                                        |
| App password of Gmail      | https://myaccount.google.com/apppasswords       | Supabase > Authentication > Emails > SMTP Settings           |
| Access token of Supabase   | https://supabase.com/dashboard/account/tokens   | `npx supabase login`                                         |
| Token of Vercel or GitHub  | Account settings of the service, under Tokens   | Sign in again                                                |

1. Delete the key **first**. Removing it from the code or the chat is not enough: whoever saw it can still use it.
2. Create a new one and save it in the place above. Never in the code, in Vercel or in a chat.
3. Look at the usage and the bill of the service since the day on which the key became public.
4. Run `npm run test:secrets -- --history`. If the key is in the history of the code, treat it as public for ever.

The address of the project and the key that starts with `sb_publishable_` are public on purpose. They open nothing without a login.

## Somebody else is in an account

Signs: the person got an email about a change they did not make, or the activity log shows a changed password, a changed address or a switched-off second step.

1. **Admin > Users > the account > Suspend.** This ends every login at once, also in browsers that are open.
2. Talk to the person on another way than the email address of the account.
3. Set the right address again if it was changed. **Remove two-step** if the authenticator belongs to somebody else.
4. **Reactivate** the account. The person chooses a new password with **Forgot your password?** and switches on two-step verification.
5. Read what the account did in the activity log since the first sign.

**It is your own account:** change the password of your email account first. Then use **Log out on all devices** and choose a new password. If you cannot get in any more, sign in to Supabase and run this in the SQL Editor. It ends all logins of the account.

```sql
delete from auth.sessions where user_id = (select id from auth.users where email = 'YOU@EXAMPLE.COM');
```

## Data of students became visible

1. **Close the website**, or switch off the part that has the problem.
2. End all logins: Admin > Platform settings > **Log everyone out**.
3. Save the logs. Find out which records, of whom, since when, and who opened them.
4. Look at **Admin > Security**. It names tables without rules and open file stores.
5. Repair the rule with a new migration and a test that repeats the leak. Run `npm test`.
6. Tell the people concerned.

Passwords would not be readable even in a complete copy of the database. Ask people to change them anyway.

## A teacher or reviewer sees or does what they should not

1. **Admin > Users > the account > Remove role.** It works at once.
2. Read their entries in the activity log, and look at classes and questions they made.
3. Content is changed back by hand. The log says which record it was. For many records, use the [backup](BACKUP_AND_RECOVERY.md).
4. Check how they got the role: the entry "Gave a role" or "Approved a teacher" names the person who did it.

## The control panel was used by a stranger

1. Remove the administrator role of that account and suspend it.
2. Platform settings > **Log everyone out**.
3. Read all entries since then: roles, exports, imports, settings, AI limits.
4. If it was the owner's account, see "It is your own account" above. Then check `OWNER_ADMIN_EMAIL` in the secrets of the functions.

## GitHub, Vercel or Supabase was entered by a stranger

This is the worst case, because these accounts control everything.

1. Change the password of the service **and of the email account behind it**. Switch on two-step verification.
2. End all other sessions and delete all access tokens there.
3. **GitHub:** look at the newest changes, at collaborators, deploy keys, webhooks and applications. Do not publish anything until each change since then is explained.
4. **Vercel:** Deployments > promote the last version that you know > look at members, tokens and environment variables.
5. **Supabase:** make every key above worthless, look at the members of the organisation, at the functions and at the Advisors. Publish the functions again from your own computer.
6. Compare the database with the code: `npx supabase db diff`. It must find nothing.

## Somebody uses up the AI or floods the website

1. **Admin > AI usage** shows who asks how much. Set an own limit for that account, or suspend it.
2. Pause the AI, or pause new accounts, in Admin > Overview.
3. **Admin > Security** counts how many people reached a limit in the last seven days.
4. If robots register, switch on CAPTCHA protection in Supabase. The [security guide](SECURITY_GUIDE.md) says what is missing for it.
