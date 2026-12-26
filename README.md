# Wordside · Supabase pilot

A working classroom pilot for fictional records. The teacher view uses Lavender Editorial and the student journal uses Digital Folio. No Mathside data or credentials are needed.

## Where to connect Supabase

Open **[js/config.js](js/config.js)**. In the dedicated Wordside project on [Supabase](https://supabase.com/dashboard), click **Connect**. Set the Project URL and the publishable key for your project. The publishable key is also under Project Settings → API Keys. See [js/config.example.js](js/config.example.js) for the format.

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
7. Choose **Create account**, register with a trusted test inbox, follow the email confirmation link and sign in as the new teacher. Create a class and a fictional student. Deliver the generated login privately and change the password in Account. Student IDs map to synthetic email addresses with no inbox. After verifying the student's identity, a teacher can issue a new temporary password from the roster. Never share demo passwords with real students.
8. Publish a written task, submit from the student account, grade as teacher, request a revision and verify the next submission. Repeat with unrelated users to confirm isolation. Verify that logged-out callers cannot access records, unauthenticated function requests return 401, and students cannot provision accounts. Test recovery links, email delivery, archival, rate limits and failed provisioning in the dedicated project. A failed invitation can leave an unlinked Auth account. Inspect it before retrying. Unlinked identities have no classroom access.


## Classroom management functions — install after existing Wordside setup

Install database changes and deploy the functions separately from the static website. Skip scripts that are already installed.

**Existing hosted Wordside:** do not rerun the initial SQL or the optional admin
bootstrap. Check that the verified teacher registration migration is installed.
Back up the dedicated Wordside database, then run
[03-classroom-management.sql](supabase/sql/03-classroom-management.sql) once in its
SQL Editor, before deploying the management functions. It installs transactional
service-only RPCs, foreign-key cascades limited to dependent classroom records,
and a private durable Auth-deletion retry queue. It deletes no existing rows on
installation. Run during a quiet period because rebuilding foreign keys requires
table locks. It does not change authentication providers, existing roles or
existing RLS policies. Do not run the script in Mathside.

For a new Wordside project, install `01-wordside.sql`, then the verified teacher
registration migration, then `03-classroom-management.sql`, then [04-teaching.sql](supabase/sql/04-teaching.sql). The
`02-bootstrap-admin.sql` file remains optional. The management script is
intentionally a numbered SQL Editor script, not an additional CLI migration;
do not use both installation methods for the same schema.

After applying the SQL, deploy the new functions from the repository root with
the Supabase CLI linked to **Wordside only**. Confirm the project reference before
running these commands. The existing `create-student` and optional legacy
`create-teacher` remain available; if creating a new project, deploy those too.

```sh
supabase login
supabase link --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy create-student --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy create-teacher --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy create-students --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy delete-class --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy delete-student --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy remove-student --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy delete-assignment --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy delete-activity --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy delete-performance-task --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy reset-student-password --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy reset-student-passwords --project-ref uwcohsuqlrekzdqeydcw
supabase functions deploy retry-student-deletions --project-ref uwcohsuqlrekzdqeydcw
```

The functions use the hosted server-only service-role key, Supabase Auth
`getUser` to verify the caller's bearer token, and the database-held teacher
role and ownership. Gateway JWT verification is disabled in config as for the
existing functions; **this is not anonymous access**. The code rejects invalid
sessions, and the management RPCs are not callable by public or authenticated
browser roles. Do not put service credentials in GitHub or the browser.

### API contract (for wiring the teacher UI later)

Call with `api.functions.invoke(functionName, { body })` from the authenticated
Wordside browser client, after presenting a clear confirmation for destructive
changes. IDs below are placeholders for actual UUIDs selected in the teacher UI.

| Function | JSON body | Effect |
| --- | --- | --- |
| `create-student` | `{"class_id":"UUID","name":"Name"}` | Existing single account creation; returns username and initial password. |
| `create-students` | `{"class_id":"UUID","students":[{"name":"Name"}],"confirm":true}` | Up to 20; separate generated credentials; per-item results. |
| `delete-class` | `{"class_id":"UUID","delete_accounts":false,"confirm":true}` | Permanently deletes the class and its activities/PTs, enrollments, submissions and reviews. Keeps accounts by default in the UI; set true only after explicit choice. When true, permanently deletes only teacher-created students with no remaining enrollments or submissions; preserves students with other class records. |
| `delete-student` | `{"student_id":"UUID","class_id":"UUID","delete_account":true,"confirm":true}` | Permanently deletes the teacher-created student's account and their Wordside records across that teacher's classes. With false, removes the membership and retains their submitted work and account. A class is required for removal only; standalone account deletion allows omitting it. |
| `remove-student` | `{"student_id":"UUID","class_id":"UUID","confirm":true}` | Remove enrollment only; keep submitted work, grades, other enrollments and account. |
| `delete-assignment` | `{"assignment_id":"UUID","confirm":true}` | Deletes either activity or PT and its submissions/reviews. |
| `delete-activity` | `{"assignment_id":"UUID","confirm":true}` | Same, but only if its kind is Activity. |
| `delete-performance-task` | `{"assignment_id":"UUID","confirm":true}` | Same, but only if its kind is Performance task. |
| `reset-student-password` | `{"student_id":"UUID","class_id":"UUID","confirm":true}` | Generate a new temporary password for a teacher-created synthetic student account; class is optional. |
| `reset-student-passwords` | `{"class_id":"UUID","student_ids":["UUID"],"confirm":true}` | Up to 20 distinct students, one unique temporary password each. |
| `retry-student-deletions` | `{"confirm":true}` | Retries only the signed-in teacher's already-authorized pending Auth deletions. Up to 10 per call. |

A class/student deletion may return HTTP 202 and `retry_required:true` if its
profile deletion committed but some Auth deletion is still pending. The affected
accounts no longer have a Wordside profile or classroom access. Retry using
`retry-student-deletions` until `pending_auth_count` is zero. No arbitrary
student IDs can be supplied to the retry endpoint. Do not display full success
until the queue is cleared. Batch creation and reset return HTTP 207 if partial
and include per-item results; never retry successful items or expose generated
credentials in logs. Share temporary credentials privately. Reset replaces the
password but does not guarantee instant revocation of existing access tokens.

Archiving preserves the classroom. Deletion permanently removes its records.
After a confirmed class or assessment deletion the teacher interface requests
removal of the associated private files. Direct database deletions, interrupted
uploads or connection failures may leave unreferenced objects. Include a check
for those objects in the school's retention process.

### Regression checks

Run locally (never with real student data):

```sh
npm ci
npm test
npm run test:management-edge
npm run test:management-database
```

The management database test uses an isolated embedded PostgreSQL database and
fictional users. Test the backend in a dedicated staging project before wiring
the live UI or processing real student records. Verify unrelated teachers cannot
delete classes, accounts, or assignments; verify pending Auth deletion recovery,
student isolation, and returned temporary credentials. Run Supabase security
advisors after the SQL is applied.


## Classwork and records

[04-teaching.sql](supabase/sql/04-teaching.sql) adds class themes, questions, answers, release times and a private storage bucket. The hosted project already has this update. For another project, apply it once in the SQL Editor after the earlier scripts. No scheduled function is required.

- Choose a cover while creating or editing a class. Open the cover to search the roster, enroll learners, create accounts or reset passwords in batches of up to 20. Removing a learner keeps the account and submissions.
- Activities support multiple choice, short answers and essays in one assignment. Use the passage toolbar for headings, bold and italic text. Preview before publishing. A new competency saves immediately to the teacher’s list.
- Attach up to three files per activity or performance task, each up to 10 MiB. Supported types are PDF, DOCX, TXT, JPEG, PNG and WebP. Demo files last for the current page session only. The hosted site uploads files privately when you submit the form. Release is enforced by the database clock. The teacher enters a local date and time before the deadline. Student Home and Tasks check for new scheduled posts every minute while visible. A refresh also fetches the latest work.
- In Class Record, choose a class and either Written Works or Performance Tasks. Select a response to review it. The Excel export includes every learner on the selected tab, across all pages. Scores reflect the latest submission. Ungraded work contributes no earned points. Totals are raw points. The browser builds the workbook locally using [fflate](js/vendor/fflate-LICENSE.txt).

## Local checks

- `npm test` runs the migration in embedded PostgreSQL with simulated Supabase roles and Auth identities. It checks isolation, enrollment, submission versions, grading and privileges.
- `npm run test:edge` runs Deno handler tests using simulated network responses.
- `npm run test:flow` runs Chromium against an already running unconfigured demo at http://127.0.0.1:5173. Set CHROMIUM to your executable if it differs from /usr/bin/chromium.
- `node tests/coursework.mjs` tests a fictional class, a mixed-question activity, scheduled publication, an attachment, a student submission, feedback and Excel export with Vite running on port 5173.
- `npm run build` compiles the site. Run again after configuring the dedicated project.

## Pilot boundaries

Teachers can create and archive classes, provision students, publish whole-class activities or performance tasks, review responses, score and request revisions. Students can recover drafts on the same device, submit, read feedback and revise. Scores reflect individual submissions. The notebook, resource library, competency list and calendar reminders use private text entries. The student calendar lists deadlines. Refresh to load other users’ changes.

Teachers grade each submission manually. Anchored annotations, automatic checking, audio, reusable rubrics, formal grade computations, data imports, notification delivery, offline synchronization, production audit and retention tooling are pending. No production deployment or Cloudflare resources are included. Before handling real students, implement school-approved privacy and consent notices, data retention and backups, review local draft storage on shared devices, enforce account recovery and credential rotation, complete abuse protection and authorization testing, and verify regulatory and grading requirements. Use separate staging and production projects after approval.

## Teacher materials and portrait

Resource Library lists files attached to activities and performance tasks. Teachers can open, archive and restore files. Archiving is a preference saved in this browser. Deleting removes a file reference from an active assignment and requests object cleanup. Apply [05-material-management.sql](supabase/sql/05-material-management.sql) once after the teaching schema for deletion permissions. Profile pictures are saved in the current browser only, with a 1 MB limit. They do not sync between devices.
