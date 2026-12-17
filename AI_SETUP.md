# Enable recipe generation

The assistant calls the OpenAI Responses API through a server endpoint. The API key stays on the server and is never sent to the browser.

## Deploy on Vercel

1. Push this project to the Git repository connected to your Vercel project, or import the repository in Vercel.
2. In Vercel, open **Project Settings → Environment Variables** and add `OPENAI_API_KEY` with your OpenAI API key. Add it to Production, and Preview too if you want the assistant to work on preview deployments.
3. Optionally add `OPENAI_MODEL` with a model available to your OpenAI API project. If omitted, the function uses `gpt-6-luna`.
4. Redeploy after saving the variables. Vercel does not apply changed environment variables to deployments that already exist.

The static pages are served from the project root. `api/ai/generate-recipe.mjs` supplies the `/api/ai/generate-recipe` serverless endpoint used by the assistant. The function is limited to eight requests per minute per client IP. Keep `.env` out of Git; it is ignored by `.gitignore`.

## Site admin and shared content

Recipes and comments are stored in the project's private Vercel Blob store. The site admin can sign in at `/admin.html` and delete individual items or all shared recipes/comments. In Vercel Project Settings → Environment Variables, add `FOODIE_ADMIN_USERNAME` and `FOODIE_ADMIN_PASSWORD` as Production secrets. Use a fresh, unique password; do not put it in chat or source files. `ADMIN_SESSION_SECRET` is generated for Production by the deployment setup. Redeploy after adding the password. Recipes and comments saved only in visitors' browser storage before shared storage was added are not included in the Vercel database.

## Run locally

1. Put `OPENAI_API_KEY` in `.env` in this folder. You can optionally set `OPENAI_MODEL` and `PORT` there.
2. Run `npm start` from this folder and open `http://localhost:3000`.

The API key is created in your [OpenAI Platform account](https://platform.openai.com/api-keys). API usage may require billing to be enabled.
