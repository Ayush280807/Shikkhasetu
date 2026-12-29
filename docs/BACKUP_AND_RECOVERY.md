# Backup and recovery

**The free plan of Supabase makes no backups.** So this project makes its own.

## Save the database

```powershell
npm run backup
```

This reads all records of the live database without changing anything, and writes one encrypted file into `ShikkhaSetu-backups` in your user folder. Then it restores the file into an empty database on this computer and compares **every single record**. Only when all are equal does it say so.

Make one **every week, and before each change of the database.** Look at the last line: it must say "Restored and compared".

| What                                                 | Is it in the file?                                                                                      |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| All tables of the platform                           | Yes, except counters that are out of date after some minutes                                            |
| Accounts: name, address, dates                       | Yes                                                                                                     |
| Password hashes, authenticators, logins              | **No, on purpose.** After a complete loss everybody chooses a new password with "Forgot your password?" |
| Uploaded files, such as pictures and question papers | **No.** Only the list of them. They are in Supabase > Storage                                           |
| Code, functions, rules, settings                     | On GitHub                                                                                               |
| Secrets, such as the AI key                          | No. They are in your password manager, or you make new ones                                             |

**Who can open the file:** only your Windows account on this computer. If the computer breaks, the file is worthless. For a file that also opens elsewhere, set a password before, and keep it in your password manager:

```powershell
$env:BACKUP_PASSWORD = Read-Host 'Password for the backup'; npm run backup; Remove-Item Env:BACKUP_PASSWORD
```

Then copy the file to another place, such as an external disk.

Test the newest file again at any time:

```powershell
npm run backup -- check
```

## Bring something back

**Some records were changed or deleted by mistake.** Write the restore file, look up the records in it, and put only these back in Supabase > SQL Editor.

```powershell
npm run backup -- sql
```

This file is **not encrypted** and holds personal data. Delete it as soon as you are done.

**The whole project is lost.**

1. Create a new Supabase project and follow the [deployment guide](DEPLOYMENT_GUIDE.md), steps 1 to 4: tables, functions, settings, secrets.
2. Write the restore file with the command above and run it there in the SQL Editor, or with `psql` for a large file.
3. Put the address and the public key of the new project into Vercel, `vercel.json` and `supabase/config.toml`, and publish the website.
4. Everybody uses "Forgot your password?" once.

These steps were tried with a database on the development computer, not with a second real project.

## Undo a release

| What      | How                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------- |
| Website   | Vercel > Deployments > the last one of the version you want > **Promote**. It takes seconds       |
| Functions | `git checkout` of the version before, then `npx supabase functions deploy --use-api`              |
| Database  | A new migration that turns the change back. Never edit or delete a migration that is already live |

**Version 0.16 in particular.** If people are logged out all the time, run this in the SQL Editor. It turns off the new check of the login and the timer, and nothing else:

```sql
create or replace function private.has_login() returns boolean
language sql stable security definer set search_path = '' as $$ select true $$;
select cron.unschedule('shikkhasetu-logins');
```
