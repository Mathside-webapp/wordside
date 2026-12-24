# Wordside · Supabase pilot

A working classroom pilot for fictional records. The teacher view uses Lavender Editorial and the student journal uses Digital Folio. No Mathside data or credentials are needed.

## Where to connect Supabase

Open **[js/config.js](js/config.js)**. In the dedicated Wordside project on [Supabase](https://supabase.com/dashboard), click **Connect**. Copy the Project URL and the publishable key into the two empty strings. The publishable key is also under Project Settings → API Keys. See [js/config.example.js](js/config.example.js) for the format.

| Wordside setting | Supabase value |
| --- | --- |
| `SUPABASE_URL` | `https://YOUR_PROJECT_REF.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Public key beginning with `sb_publishable_` |

Save and restart Vite, or rebuild the site. This public repository and the browser bundle must never contain a secret key, service role key or database password. Connecting the browser does not install the database or functions. Follow the setup below before signing in.

As an alternative, leave [js/config.js](js/config.js) blank and copy [.env.example](.env.example) to `.env.local` at the project root. Set both `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. If either Vite setting is provided, the environment takes precedence as a pair. These values are visible in the built website.

## Project files

- [index.html](index.html) loads [js/app.js](js/app.js). [js/supabase.js](js/supabase.js) initializes the client and [js/data.js](js/data.js) handles classroom records.
- [css/](css/) contains styles and [assets/](assets/) contains the artwork.
- [supabase/sql/](supabase/sql/) holds numbered SQL Editor scripts. [supabase/functions/](supabase/functions/) contains the account functions and shared handler.
- [tests/](tests/) contains the database, function and browser tests.

## GitHub Pages

The branch root works at `/wordside/` without a build step. The browser loads relative modules, local fonts and the Supabase browser bundle. After SDK or font upgrades, run `node scripts/static-assets.mjs` and commit the regenerated assets. Test the configured page with `node tests/pages.mjs` and the compiled version with `npm run build && SITE_ROOT=dist node tests/pages.mjs`. These tests open the sign-in forms without submitting credentials.

For Pages, use `https://mathside-webapp.github.io/wordside/` including the trailing slash in the dedicated project's Auth redirect settings. Keep the Site URL pointed at the intended invitation destination.

## Try the local demo

Use Node 24. From this directory run `npm ci` and `npm run dev`. With both js/config.js fields and Vite settings blank in your local copy, open the Vite address and select **Sign in**, then choose **Explore as teacher** or **Explore as student**. Switch roles by signing out. Demo records stay in this browser. Use the same origin for both roles. Clear local site data to reset. Demo mode has no authentication and must never hold real information.

## Connect a new, empty Wordside Supabase project

1. Confirm the project name and reference in the Supabase dashboard. Check the organization, region and billing. Use a new, isolated development project. Never run these files on Mathside. Keep credentials and personal data out of the repository.
2. In Authentication, enable public email signup and **Confirm email**; disable anonymous sign-ins and unused providers. Require at least 12 characters. Set Site URL and permitted redirect URL to `https://mathside-webapp.github.io/wordside/` for the hosted app, or the exact development origin. Configure custom SMTP for external teacher verification and recovery; the built-in service is restricted to authorized project team addresses. Hosted Auth settings need separate configuration. Deploying functions does not apply them.
3. In the project SQL Editor, run [01-wordside.sql](supabase/sql/01-wordside.sql) once. It creates the classroom tables, indexes, row policies, service-only account registration and grants in a transaction. Alternatively use the Supabase CLI to link and push the migration as shown below. Use just one method. The browser uses the public Data API with RLS. Keep wordside_private outside exposed schemas.
4. Apply [the self-service teacher registration migration](supabase/migrations/20261224010833_self_service_verified_teacher_registration.sql) once, after the initial schema. Existing hosted Wordside already has this migration applied. Teachers now create accounts on the website, provide their name, school and grade levels, and verify their email. The database grants only the teacher role and preserves existing profiles. The [technical admin bootstrap](supabase/sql/02-bootstrap-admin.sql) is optional, solely for legacy staff invitation administration; it is not required for sign-up.
5. Deploy both functions from this directory using the Supabase CLI. Authenticate locally. Confirm the exact Wordside project ref before each write.

```sh
supabase login
supabase link --project-ref YOUR_WORDSIDE_REF
# Only when using CLI migrations instead of the SQL Editor
supabase db push --dry-run
supabase db push
# Required with either migration path
supabase functions deploy create-teacher --project-ref YOUR_WORDSIDE_REF
supabase functions deploy create-student --project-ref YOUR_WORDSIDE_REF
```

The CLI reads supabase/config.toml. Both endpoints validate the bearer token via Auth getUser before any privileged query and check the server-held role. Gateway JWT checking is disabled to allow modern signing keys. Keep the shared handler intact. Hosted functions use Supabase's built-in URL and server-only key. Do not put service credentials, database passwords or management tokens into Vite, GitHub, browser storage or chat.

6. Enter the Wordside project settings as described in [Where to connect Supabase](#where-to-connect-supabase). Restart Vite. A production build without settings disables login.
7. Choose **Create account**, register with a trusted test inbox, follow the email confirmation link and sign in as the new teacher. Create a class and a fictional student. Deliver the generated login privately and change the password in Account. Student IDs map to synthetic email addresses with no inbox. To recover a student password, a trusted operator must verify identity and reset via Auth administration. Never share demo passwords with real students.
8. Publish a written task, submit from the student account, grade as teacher, request a revision and verify the next submission. Repeat with unrelated users to confirm isolation. Verify that logged-out callers cannot access records, unauthenticated function requests return 401, and students cannot provision accounts. Test recovery links, email delivery, archival, rate limits and failed provisioning in the dedicated project. A failed invitation can leave an unlinked Auth account. Inspect it before retrying. Unlinked identities have no classroom access.

## Local checks

- `npm test` runs the migration in embedded PostgreSQL with simulated Supabase roles and Auth identities. It checks isolation, enrollment, submission versions, grading and privileges.
- `npm run test:edge` runs Deno handler tests using simulated network responses.
- `npm run test:flow` runs Chromium against an already running unconfigured demo at http://127.0.0.1:5173. Set CHROMIUM to your executable if it differs from /usr/bin/chromium.
- `npm run build` compiles the site. Run again after configuring the dedicated project.

## Pilot boundaries

Teachers can create and archive classes, provision students, publish whole-class activities or performance tasks, review responses, score and request revisions. Students can recover drafts on the same device, submit, read feedback and revise. Scores reflect individual submissions. The notebook, resource library, competency list and calendar reminders use private text entries. The calendar lists deadlines. Refresh to load other users’ changes.

All categories currently accept written answers with manual evaluation. Rich text, anchored annotations, automatic checking, audio and file handling, reusable rubrics, formal grade computations, imports and exports, notification delivery, offline synchronization, production audit and retention tooling are pending. No production deployment or Cloudflare resources are included. Before handling real students, implement school-approved privacy and consent notices, data retention and backups, review local draft storage on shared devices, enforce account recovery and credential rotation, complete abuse protection and authorization testing, and verify regulatory and grading requirements. Use separate staging and production projects after approval.
