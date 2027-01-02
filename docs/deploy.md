# Deploy your own

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/kinskiwu/trailblzrs)

The button runs a free Render web service from [`render.yaml`](../render.yaml). A copy made from this repository redeploys whenever its `main` changes. To control your own updates, fork the repository and open `https://render.com/deploy?repo=` followed by your fork's URL.

1. Create a free [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database) cluster and a database user with a strong password.
2. In Atlas **Network Access**, allow `0.0.0.0/0`. Free Render services have no fixed outbound IP.
3. Get an API key from the [NPS developer site](https://www.nps.gov/subjects/developer/get-started.htm).
4. Optionally, create the Google Maps keys described in the [setup guide](setup.md). Leave them blank to skip routing and the map. Add your `onrender.com` address to the browser key's allowed referrers.
5. Add a database name, such as `app`, to the Atlas connection string. It goes after the host and before any `?`, as in `mongodb+srv://<user>:<password>@<host>/app?<options>`. Without a name, MongoDB stores your data in a database called `test`.

   Press the button. Paste the connection string as `MONGODB_URI` and the NPS key as `NPS_API_KEY`.

6. After the first deploy, add your first account from `server/`. Copy `MONGODB_URI`, `NPS_API_KEY` and `BETTER_AUTH_SECRET` from your service's **Environment** page. Put them in a temporary file outside the repository, such as `~/trailblzrs-prod.env`, with your `onrender.com` address. Run `umask 077` first so only you can read the file:

   ```bash
   NODE_ENV='production'
   MONGODB_URI='…'
   NPS_API_KEY='…'
   BETTER_AUTH_SECRET='…'
   BETTER_AUTH_URL='https://….onrender.com'
   ```

   Load the file in a bash or zsh subshell and add the account:

   ```bash
   (set -a && . ~/trailblzrs-prod.env && set +a && npm run users:add -- --email <email> --name <name>)
   ```

   Then delete the file:

   ```bash
   rm ~/trailblzrs-prod.env
   ```

   The values stay out of your shell history. Each variable in the file wins over `server/.env`, and any variable it leaves out comes from `server/.env`. `NODE_ENV='production'` makes `npm run seed:dev` refuse to run. Keep `server/.env` on your development database.

The service uses its `onrender.com` address for sign-in. For a custom domain, set `BETTER_AUTH_URL` to that address. A free service sleeps after 15 minutes idle and takes about a minute to wake.
