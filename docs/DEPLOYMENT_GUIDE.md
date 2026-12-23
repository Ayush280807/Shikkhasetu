# Deployment guide

**Live site:** https://shikkhasetu-learn.vercel.app (Vercel project `shikkhasetu-learn`, free Hobby plan)

`sikshasetu.vercel.app` and `shikkhasetu.vercel.app` belong to other people. Don't claim or reuse them.

Never put a secret in chat, in code or in Vercel. Run all commands in `C:\dev\shikkhasetu`.

## What is done, and what only you can do

| Step                               | State on 23 December 2026                                                                                       |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 1, 2. Supabase project and backend | Done. Project `ncuvnmquuvveoqguxvzw`, Mumbai, free plan                                                         |
| 3. Sign-in settings                | Done, except the **email sender**. Until you add one, new students do not get their email code                  |
| 4. AI key                          | **Yours to do.** The AI answers nothing until the key is there                                                  |
| 5. Website settings in Vercel      | Done. GitHub is not connected to Vercel yet (point 2 of the step), so a push does not update the site by itself |
| 6. First administrator             | **Yours to do**, after you register                                                                             |

The steps below are complete, so they also work for a second project, such as staging.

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

3. **Google (optional, free).** In https://console.cloud.google.com, create an OAuth client of type "Web application". Add the callback address that Supabase shows under **Sign In / Providers > Google** as an authorised redirect URI. Paste the client ID and secret into that Supabase page.

The website shows the Google button only after it is switched on here. Email and password work without it.

## 4. The AI key (free with Groq)

1. Sign in at https://console.groq.com/keys and create a key used only by this project.
2. In **Supabase > Edge Functions > Secrets**, add `AI_COMPATIBLE_API_KEY` with that key. A new project also needs `AI_COMPATIBLE_BASE_URL` = `https://api.groq.com/openai/v1` and `ALLOWED_ORIGINS` = `https://shikkhasetu-learn.vercel.app`. For this project both are already there.
3. In **Admin > AI settings**, press the test button of each model. It shows the reason if something is wrong.

The free plan is small. See [AI_ENGINE](AI_ENGINE.md). **To switch to OpenAI later (paid):** set a monthly spending limit at https://platform.openai.com, add its key as `OPENAI_API_KEY`, then press **Use OpenAI** in Admin > AI settings.

## 5. Connect the website (Vercel)

1. In **shikkhasetu-learn > Settings > Environment Variables**, add these for Production. Both are public values, found in Supabase under **Project Settings > API Keys** and **Data API**.

   | Name                            | Value                                      |
   | ------------------------------- | ------------------------------------------ |
   | `VITE_SUPABASE_URL`             | `https://YOUR_PROJECT_REF.supabase.co`     |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | The key that starts with `sb_publishable_` |

2. In **Settings > Git**, connect `Ayush280807/sikshasetu`, giving Vercel access only to that repository. Every push to `main` then updates the site.
3. Redeploy. Environment variables are used only by new deployments.

## 6. Make yourself administrator

Register on the website first. Then run this in **Supabase > SQL Editor**, with your own address:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'YOU@EXAMPLE.COM';
```

Then set up **two-step verification** on the website under **Settings and privacy**. The admin area opens only for accounts that use it. Later administrators can be added in the admin area.

**If you lose your phone,** remove the old authenticator with this, log in with your password, and set it up again:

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

## Environments

| Environment | Website                      | Database                                                       |
| ----------- | ---------------------------- | -------------------------------------------------------------- |
| Development | `npm run dev`                | The staging project, through `.env.local` (see `.env.example`) |
| Staging     | Vercel preview of a branch   | A second free Supabase project, set as Preview variables       |
| Production  | shikkhasetu-learn.vercel.app | The main Supabase project                                      |

Never use the production database for development or load tests.

## Undo a bad release

In Vercel, open **Deployments** and promote the previous one. Database changes are not undone by this, so add a new migration that reverses them.
