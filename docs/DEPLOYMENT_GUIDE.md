# Deployment guide

**Live site:** https://shikkhasetu-learn.vercel.app (Vercel project `shikkhasetu-learn`, free Hobby plan)

`sikshasetu.vercel.app` and `shikkhasetu.vercel.app` belong to other people. Don't claim or reuse them.

Never put a secret in chat, in code or in Vercel. Run all commands in `C:\dev\shikkhasetu`.

## What is done, and what only you can do

| Step                               | State on 23 December 2026                                                                                                         |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 1, 2. Supabase project and backend | Done. Project `ncuvnmquuvveoqguxvzw`, Mumbai, free plan                                                                           |
| 3. Sign-in settings                | Done. The **email sender** was added on 26 December 2026. Test it with a new account                                              |
| 4. AI key                          | **Yours to do.** The AI answers nothing until the key is there                                                                    |
| 5. Website settings in Vercel      | Done. GitHub is not connected to Vercel yet (point 2 of the step), so a push does not update the site by itself                   |
| 6. First administrator             | Done: the owner's account has the role. **Yours to do:** turn on two-step verification, because the admin area opens only with it |

The steps below are complete, so they also work for a second project, such as staging. For a new version of the website, go to [Publish a new version](#publish-a-new-version).

## 1. Create the Supabase project (free)

1. Sign in at https://supabase.com/dashboard and choose **New project**.
2. Name: `shikkhasetu`. Region: **South Asia (Mumbai)**. Let it generate a database password and keep it in a password manager.

The free plan has 500 MB of database, 1 GB of files, no backups, and **pauses after a week without use**. That suits a pilot. The paid plan removes the pause and adds backups.

## 2. Create the tables and the backend

Find the project reference in **Project Settings > General**. The first command opens the browser to sign in. The second asks for the database password.

```powershell
npx supabase login
```

```powershell
npx supabase link --project-ref YOUR_PROJECT_REF
```

```powershell
npx supabase db push
```

```powershell
npx supabase functions deploy --use-api
```

## 3. Sign-in settings (Supabase > Authentication)

1. **All settings except the email sender** are in `supabase/config.toml`: addresses, email confirmation, password rules and two-step verification. Compare them with the project, then apply them:

   ```powershell
   npx supabase config push
   ```

   For staging, first change `site_url` and `additional_redirect_urls` to its own address.

2. **Email sender (free with Gmail).** Supabase's own sender writes only to members of your Supabase organisation, twice an hour. To let students register:
   1. Turn on 2-Step Verification for a Gmail account, then create an **app password** at https://myaccount.google.com/apppasswords.
   2. Open **Authentication > Emails > SMTP Settings** and switch on custom SMTP. Sender: that Gmail address, with the name ShikkhaSetu. Host: `smtp.gmail.com`. Port: `465`. Username: the Gmail address. Password: the app password.
   3. Under **Authentication > Rate Limits**, raise the number of emails per hour if many students register together. Gmail itself allows about 500 a day.

   Keep "Confirm email" on. Without it, anyone could register with an address that is not theirs.

3. **Close the direct door to the database** (free). The website does not need it. The first command demands encryption, the second allows no address at all.

   ```powershell
   npx supabase ssl-enforcement update --enable-db-ssl-enforcement --experimental
   ```

   ```powershell
   npx supabase network-restrictions update --db-allow-cidr 127.0.0.1/32 --db-allow-cidr ::1/128 --experimental
   ```

4. **Google (optional, free).** In https://console.cloud.google.com, create an OAuth client of type "Web application". Add the callback address that Supabase shows under **Sign In / Providers > Google** as an authorised redirect URI. Paste the client ID and secret into that Supabase page.

The website shows the Google button only after it is switched on here. Email and password work without it.

## 4. The AI key (free with Groq)

1. Sign in at https://console.groq.com/keys and create a key used only by this project.
2. In **Supabase > Edge Functions > Secrets**, add `AI_COMPATIBLE_API_KEY` with that key. A new project also needs `AI_COMPATIBLE_BASE_URL` = `https://api.groq.com/openai/v1` and `ALLOWED_ORIGINS` = `https://shikkhasetu-learn.vercel.app`. For this project both are already there.
3. Add `OWNER_ADMIN_EMAIL` in the same place, with the confirmed address of your own account. Only this account becomes the owner, the next time it opens `/admin` with two-step verification. This visit also starts the timer that looks for news.
4. In **Admin > AI settings**, press the test button of each model. It shows the reason if something is wrong.

The free plan is small. See [AI_ENGINE](AI_ENGINE.md). **To switch to OpenAI later (paid):** set a monthly spending limit at https://platform.openai.com, add its key as `OPENAI_API_KEY`, then press **Use OpenAI** in Admin > AI settings.

## 5. Connect the website (Vercel)

1. In **shikkhasetu-learn > Settings > Environment Variables**, add these for Production and Preview. The build also needs them, because it reads the papers from the database and saves them as finished pages. Both are public values, found in Supabase under **Project Settings > API Keys** and **Data API**.

   | Name                            | Value                                      |
   | ------------------------------- | ------------------------------------------ |
   | `VITE_SUPABASE_URL`             | `https://YOUR_PROJECT_REF.supabase.co`     |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | The key that starts with `sb_publishable_` |

2. In **Settings > Git**, connect `Ayush280807/Shikkhasetu`, giving Vercel access only to that repository. Every push to `main` then updates the site.
3. Redeploy. Environment variables are used only by new deployments.
4. **Only for another Supabase project or another address:** the website may contact nothing but the addresses in `connect-src` in `vercel.json`, so put the new project there. The public address is in `src/lib/site.ts`, and in `ALLOWED_ORIGINS` (step 4).

## 6. Make yourself administrator

For this project, the role is already set. For another one, register on the website first. Then run this in **Supabase > SQL Editor**, with your own address:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'YOU@EXAMPLE.COM';
```

Then set up **two-step verification** on the website under **Settings and privacy**. The admin area opens only for accounts that use it. Later administrators can be added under **Admin > Users and roles**.

**If you lose your phone,** another administrator can remove the two-step verification on your page under Users and roles. If you are the only one, remove the old authenticator with this, log in with your password, and set it up again:

```sql
delete from auth.mfa_factors
where user_id = (select id from auth.users where email = 'YOU@EXAMPLE.COM');
```

## 7. Before you invite students

- [ ] Compare the syllabus of your stream with the official source, then mark it verified.
- [ ] Let teachers read the important questions, and mark the correct sets as checked.
- [ ] Review the 18 draft practice questions.
- [ ] Add at least one approved document per subject.
- [ ] Ask the tutor real questions in all three languages, with a fluent reviewer.
- [ ] Check the use of the AI in Admin > AI usage and in the provider's dashboard.
- [ ] Get the privacy policy and terms reviewed.
- [ ] Run the test below.

```powershell
$env:SITE_URL = 'https://shikkhasetu-learn.vercel.app'; npm run test:browser; Remove-Item Env:SITE_URL
```

## Publish a new version

The order matters: the new website expects the new database.

1. Run the checks in the [developer handbook](DEVELOPER_HANDBOOK.md#before-each-commit).
2. **Database.** Make a [backup](BACKUP_AND_RECOVERY.md) first. The second command only shows which changes are missing. The third one makes them.

   ```powershell
   npm run backup
   ```

   ```powershell
   npm run push:database
   ```

   ```powershell
   npm run push:database -- --yes
   ```

   Direct connections to the database are closed for the whole world. The last command opens them for your computer only, and closes them again at the end. A plain `npx supabase db push` is refused.

3. **Backend functions.**

   ```powershell
   npx supabase functions deploy --use-api
   ```

4. **Website.** First publish it as a preview. If GitHub is connected to Vercel, a pull request does this. If not, use this command:

   ```powershell
   npx vercel deploy
   ```

   Open a paper, a wrong address and the log-in page in the preview. The browser test can check it too: put its address into the command of step 7. A preview may ask you to log in to Vercel first. The backend refuses previews on purpose, so the AI does not answer there.

5. If the preview is right, merge the pull request, or publish it with this command. Then run the test of step 7 on the live site.

   ```powershell
   npx vercel deploy --prod
   ```

6. Open **Supabase > Advisors** and look for new security warnings.

**After correcting many important questions,** redeploy the website. Readers see corrections at once, but search engines read the finished pages, which are as old as the last deployment.

## Environments

| Environment | Website                      | Database                                                       |
| ----------- | ---------------------------- | -------------------------------------------------------------- |
| Development | `npm run dev`                | The staging project, through `.env.local` (see `.env.example`) |
| Staging     | Vercel preview of a branch   | A second free Supabase project, set as Preview variables       |
| Production  | shikkhasetu-learn.vercel.app | The main Supabase project                                      |

Never use the production database for development or load tests.

## Undo a bad release

In Vercel, open **Deployments** and promote the previous one. Database changes are not undone by this, so add a new migration that reverses them. More in [backup and recovery](BACKUP_AND_RECOVERY.md#undo-a-release).
