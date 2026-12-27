# Wordside storage limits (v26)

## Current production path

- Profile photo source: 100 MiB on teacher and student sites. The browser decodes and crops the source; only a compact JPEG data URL is stored. Existing database constraints remain 1,450,000 characters for teacher portraits and 150,000 characters for student portraits.
- Teacher task materials: three files, 10 MiB each, private wordside-materials bucket.
- Student output: ten files, 15 MiB each, private wordside-outputs bucket.
- The two bucket maximums were verified on the live Wordside Supabase project. Do not raise the frontend limit above the active storage limits.

## Proposed R2 configuration (not yet implemented)

- 1 GiB per attachment, with an explicit total upload limit per submission/task; retain existing file-type and count checks unless changed by the teacher.
- Keep private bucket access and authorize every upload, download, and deletion against the Wordside user, assignment, and enrollment. Never expose R2 credentials to the browser.
- Use resumable multipart uploads for large files, progress reporting, cancellation, retry of failed parts, per-account quotas, and orphan cleanup.
- Add database metadata for provider/object key, size, MIME type and upload state. Maintain existing Supabase attachment downloads until migration and verification are finished.
- Verify archive, submission clearing, class/account closure, deleted attachments, and failed/abandoned uploads across both storage providers before switching production.
- Cloudflare reference: https://developers.cloudflare.com/r2/platform/limits/
- Supabase reference: https://supabase.com/docs/guides/storage/uploads/file-limits
