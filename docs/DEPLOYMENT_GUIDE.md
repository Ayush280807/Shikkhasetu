# Deployment guide

**Live site:** https://shikkhasetu-learn.vercel.app (Vercel project `shikkhasetu-learn`, free Hobby plan)

`sikshasetu.vercel.app` and `shikkhasetu.vercel.app` belong to other people. Don't claim or reuse them.

Never put a secret in chat, in code or in Vercel. Run all commands in `C:\dev\shikkhasetu`.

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

1. **URL Configuration.** Site URL: `https://shikkhasetu-learn.vercel.app`. Redirect URLs: `https://shikkhasetu-learn.vercel.app/**` and `http://localhost:5173/**`.
2. **Email.** Keep "Confirm email" on. Supabase's built-in sender is only for testing and allows very few emails per hour. Before inviting students, connect your own sender under **SMTP Settings**.
3. **Google (optional, free).** In https://console.cloud.google.com, create an OAuth client of type "Web application". Add the callback address that Supabase shows under **Sign In / Providers > Google** as an authorised redirect URI. Paste the client ID and secret into that Supabase page.

The website shows the Google button only after it is switched on here. Email and password work without it.

## 4. The AI key (paid)

1. In https://platform.openai.com, add billing and set a low monthly **spending limit**.
2. Create a key used only by this project.
3. In **Supabase > Edge Functions > Secrets**, add `OPENAI_API_KEY`, and `ALLOWED_ORIGINS` with the value `https://shikkhasetu-learn.vercel.app`.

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

Log out and in again. The Admin area appears. Later administrators can be added there.

## 7. Before you invite students

- [ ] Compare the pilot syllabus with the official source, then mark it verified.
- [ ] Review the 18 draft questions.
- [ ] Add at least one approved document per subject.
- [ ] Ask the tutor real questions in all three languages, with a fluent reviewer.
- [ ] Check spending in Admin > AI usage and in the OpenAI dashboard.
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
