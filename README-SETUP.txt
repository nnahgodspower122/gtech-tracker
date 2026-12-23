GTECH AUDIO HOURS TRACKER — SUPABASE EDITION

YOUR PROJECT IS ALREADY CONNECTED
- Supabase project: gtech-tracking
- Project URL: https://eiywvgcaaugcdqguzhmc.supabase.co
- config.js is already filled with the publishable key you supplied.
- Do not add your database password to any app file.

WHAT'S INCLUDED
- Responsive reviewer and admin dashboards.
- Shared database records across browsers and devices through Supabase.
- Reviewer login and daily audio-hour entries.
- Admin monthly team hours and pay summaries (₦6,000 per audio hour).
- Database schema and Row Level Security policies in supabase-setup.sql.

WHAT TO DO NEXT

STEP 1 — RUN THE DATABASE SETUP (ONLY IF YOU HAVE NOT ALREADY DONE THIS)
1. Open https://supabase.com/dashboard and select gtech-tracking.
2. Open SQL Editor > New query.
3. Open supabase-setup.sql from this folder and copy all its contents.
4. Paste into the SQL Editor and click Run.
5. A successful run should show: Success. No rows returned.
If you already ran this SQL successfully, do not run it again just because you downloaded this updated ZIP.

STEP 2 — CREATE THE THREE LOGIN USERS
In Supabase, open Authentication > Users > Add user. Create these users:
- Email: nnahgodspower122@gtech-audio-tracker.com
  Password: use a strong password you choose for the admin account.
- Email: precious122@gtech-audio-tracker.com
  Password: use a strong password you choose for this reviewer.
- Email: phoebe122@gtech-audio-tracker.com
  Password: use a strong password you choose for this reviewer.

For each user, mark the email as confirmed if the dashboard offers that option. These are synthetic login emails, not real mailboxes. If Supabase rejects the domain or requires email verification, use real email addresses and update the username-to-email mapping in app.js.

STEP 3 — ADD THE USER PROFILES
1. In Authentication > Users, copy the UUID for each of the three users.
2. Open SQL Editor > New query.
3. Paste the SQL below, replacing each UUID placeholder with the corresponding UUID you copied:

insert into public.profiles (id, username, role) values


4. Click Run. Run this INSERT only once, after replacing all three placeholders.

STEP 4 — DEPLOY THE WEBSITE TO NETLIFY
1. Extract this ZIP file on your computer.
2. Open Netlify and select your Gtech site (or create a new site).
3. Use the manual deploy / deploy folder option.
4. Drag the extracted folder's CONTENTS into the deploy area. Make sure index.html, app.js, style.css, and config.js are at the published root level, not buried inside another folder.
5. Wait for Netlify to finish, then open your site URL.
No build command, package installation, or Netlify Functions are required.

STEP 5 — TEST
1. Sign in as nnahgodspower122 and confirm the admin dashboard appears.
2. Sign in as precious122 and phoebe122 separately and confirm each reviewer sees their own workspace.
3. Add a small test entry, then check that the admin can see it. Delete the test entry afterward if it is not real work.

IMPORTANT SECURITY NOTES
- config.js contains your Supabase Project URL and publishable key. A publishable key is designed for browser use; database access is protected by the Row Level Security policies in the SQL setup.
- Never place a Supabase service_role key, secret key, or database password in config.js or any frontend file.
- Do not reuse the same simple password for all accounts. Use strong, unique passwords for the admin and each reviewer.
- Since the database password was shared in chat, consider changing it in Supabase Database Settings. Changing it does not require changing config.js; config.js uses the publishable key, not the database password.
- Existing data in the old LocalStorage or Netlify Blobs version is not automatically imported into this Supabase version.
