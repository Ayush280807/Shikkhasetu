# Deployment guide

**Live site:** https://shikkhasetu-learn.vercel.app (Phase 1, first deployed 23 December 2026)

It runs as the Vercel project `shikkhasetu-learn` on the free Hobby plan. `vercel.json` sets the security headers and page routing. Phase 1 needs no environment variables.

`sikshasetu.vercel.app` and `shikkhasetu.vercel.app` are other people's sites. Don't claim or reuse them.

## How updates work today

The first version was uploaded directly, so **pushing to GitHub does not update the live site yet**. To connect them:

1. In Vercel, open **shikkhasetu-learn > Settings > Git** and choose GitHub.
2. Click **Install**, sign in as the repository owner, choose **Only select repositories**, and pick `sikshasetu`.
3. Connect `Ayush280807/sikshasetu`.

After that, every push to `main` updates the live site. Do unfinished work on another branch.

## After each deployment

Test the live site from PowerShell in the project folder:

```powershell
$env:SITE_URL = 'https://shikkhasetu-learn.vercel.app'; npm run test:browser; Remove-Item Env:SITE_URL
```

## Undo a bad release

In Vercel, open **Deployments** and promote the previous one.
