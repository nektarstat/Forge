# Training and to-dos

A personal page for each day's training and to-dos, synced between devices.
The code here is public. Your check-offs and to-dos are not: they sit in your own Supabase database, readable only after you sign in.

## 1. Database (Supabase)

1. Create a project at https://supabase.com and pick a region near you, such as Frankfurt.
2. Open **SQL Editor**, paste everything from `setup.sql`, and press **Run**.
3. Open **Authentication**, then **Users**, and add a user with your email and a strong password. Turn on auto-confirm if asked.
4. In the **Authentication** sign-in settings, switch off new user sign-ups, so nobody else can make an account.
5. From the project's **Connect** window or **API Keys** settings, copy the project URL (`https://….supabase.co`) and the **publishable key** (`sb_publishable_…`).

## 2. Website (GitHub Pages)

1. Put all these files at the top level of a public repository. Pages for private repositories needs a paid GitHub plan.
2. Edit `config.js` and paste in the URL and publishable key. The publishable key is meant to be public. Never add a secret key.
3. In the repository, open **Settings**, then **Pages**. Choose **Deploy from a branch**, then `main` and `/ (root)`, and save.
4. After a minute or two, open `https://YOUR-NAME.github.io/YOUR-REPOSITORY/` and sign in.
5. On iPhone and iPad, open it in Safari, then Share, then **Add to Home Screen**.

## Good to know

- **Offline:** changes are kept on the device and sent when you're back online.
- **Pausing:** Supabase pauses free projects after about a week with too little activity. It emails first, and you can resume from its dashboard.
- **Backups:** use **Account and backup** at the bottom of the page now and then.
- **Changing the plan:** the workouts are in the `PLAN` list in `index.html`.
