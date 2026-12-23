# Wordside · Supabase pilot

A working classroom pilot for fictional records. The teacher view uses Lavender Editorial and the student journal uses Digital Folio. No Mathside data or credentials are needed.

## Try the local demo

Use Node 24. From this directory run `npm ci` and `npm run dev`. With no project configured, open the Vite address and select Teacher sign in or Student sign in. Switch roles by signing out. Demo records stay in this browser. Use the same origin for both roles. Clear local site data to reset. Demo mode has no authentication and must never hold real information.

## Connect a new, empty Wordside Supabase project

1. Confirm the project name and reference in the Supabase dashboard. Check the organization, region and billing. Use a new, isolated development project. Never run these files on Mathside. Keep this repository private.
2. In Authentication, disable public user signup, anonymous sign-ins and unused providers. Require at least 12 characters. Configure Site URL and permitted redirect URL with the exact development origin, normally `http://localhost:5173`. Use a trusted test inbox and configure staff invitation and recovery email delivery. Hosted Auth settings need separate configuration. Deploying functions does not apply them.
3. In the project SQL Editor, run [the migration](supabase/migrations/20261201000000_wordside.sql) once. It creates the classroom tables, indexes, row policies, service-only account registration and grants in a transaction. Alternatively use the Supabase CLI to link and push the migration as shown below. Use just one method. The browser uses the public Data API with RLS. Keep wordside_private outside exposed schemas.
4. In Authentication → Users, create and verify the first technical admin with a unique password. Copy the user UUID. Replace the placeholder in [bootstrap-admin.sql](supabase/bootstrap-admin.sql) locally in the SQL Editor, check the UUID and run once. Do not commit edited bootstrap data. This role approves staff invitations and cannot read classes, student records or grades through the application.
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

6. Copy .env.example to .env.local. Set VITE_SUPABASE_URL to the dedicated project URL and VITE_SUPABASE_PUBLISHABLE_KEY to its sb_publishable_ key from Project Settings → API Keys. Restart Vite. Both fields are browser-visible. A normal production build without settings disables login. The local demo runs in development without Supabase settings.
7. Sign in via Staff (Teacher sign in) with the technical administrator. Approve a test teacher and open the invitation in an independent browser session. Set the teacher password. Create a class and a fictional student. Deliver the generated login privately and change the password in Account. Student IDs map to synthetic email addresses with no inbox. To recover a student password, a trusted operator must verify identity and reset via Auth administration. Never share demo passwords with real students.
8. Publish a written task, submit from the student account, grade as teacher, request a revision and verify the next submission. Repeat with unrelated users to confirm isolation. Verify that logged-out callers cannot access records, unauthenticated function requests return 401, and students cannot provision accounts. Test recovery links, email delivery, archival, rate limits and failed provisioning in the dedicated project. A failed invitation can leave an unlinked Auth account. Inspect it before retrying. Unlinked identities have no classroom access.

## Local checks

- `npm test` runs the migration in embedded PostgreSQL with simulated Supabase roles and Auth identities. It checks isolation, enrollment, submission versions, grading and privileges.
- `npm run test:edge` runs Deno handler tests using simulated network responses.
- `npm run test:flow` runs Chromium against an already running unconfigured demo at http://127.0.0.1:5173. Set CHROMIUM to your executable if it differs from /usr/bin/chromium.
- `npm run build` compiles the site. Run again after configuring the dedicated project.

## Pilot boundaries

Teachers can create and archive classes, provision students, publish whole-class activities or performance tasks, review responses, score and request revisions. Students can recover drafts on the same device, submit, read feedback and revise. Scores reflect individual submissions. The notebook, resource library, competency list and calendar reminders use private text entries. The calendar lists deadlines. Refresh to load other users’ changes.

All categories currently accept written answers with manual evaluation. Rich text, anchored annotations, automatic checking, audio and file handling, reusable rubrics, formal grade computations, imports and exports, notification delivery, offline synchronization, production audit and retention tooling are pending. No production deployment or Cloudflare resources are included. Before handling real students, implement school-approved privacy and consent notices, data retention and backups, review local draft storage on shared devices, enforce account recovery and credential rotation, complete abuse protection and authorization testing, and verify regulatory and grading requirements. Use separate staging and production projects after approval.
