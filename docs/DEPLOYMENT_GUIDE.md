# Deployment guide

**Nothing has been deployed.** `vercel.json` is ready, and its security headers and page routing were tested locally.

## Project name

`sikshasetu.vercel.app` and `shikkhasetu.vercel.app` are live sites that appear to belong to other people. Don't import over, claim or reuse either one. Create a **new** Vercel project with a different name, such as `shikkhasetu-learn` if it is available.

## When you decide to deploy

1. Check whether Vercel is already linked to this GitHub repository: Vercel dashboard > your project > Settings > Git. If it is linked, **every push to `main` publishes the site**.
2. If it isn't linked, choose **Add New > Project** and import `Ayush280807/sikshasetu`.
3. Vercel detects Vite. Keep the default build settings. Phase 1 needs no environment variables.
4. After deploying, open `/`, `/roadmap` and a made-up address, and reload each one.

To undo a bad release, open **Deployments** in Vercel and promote the previous one.
