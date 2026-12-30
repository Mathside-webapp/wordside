# Native mobile push integration — staged, not applied
The app uses data-only Firebase Cloud Messaging notifications. Firebase is not yet connected, so this integration is not deployed. No database credentials or Firebase service-account private key go in the APK.

## Production plan
1. Register the Android release package `com.wordside.mobile` and the isolated preview package `com.wordside.mobile.preview` in the **user-owned** Firebase project. Add the matching public Android configuration. Enable FCM HTTP v1.
2. Store a dedicated service account's FCM-only credentials in Supabase Edge Function secrets (not source control). Test via a separate test account and test device.
3. Implement authenticated `wordside-mobile-device` endpoint with verified Supabase JWT; never accept owner IDs from clients. Store token + installation ID in a private table, unique token, bound to user; detach any previous account when the same installation registers. Remove registration on sign-out; prune expired or invalid tokens.
4. Mirror existing `wordside_private.outbox` events to a private native delivery queue using an AFTER INSERT trigger. Only queue when a registered native device exists; copy event ID, assignment ID, recipient, category, available time. Existing browser push queue stays unchanged.
5. A cron-dispatched Edge Function claims bounded batches via SKIP LOCKED, verifies recipient enrollment/class ownership and active assignment and current push category preference before sending. Retry with bounded exponential backoff; remove invalid tokens. Use FCM data-only payload containing event ID and intended authenticated account ID, not names, LRNs, scores, feedback, or submission content. Device opens the existing authenticated inbox.
6. Test publish, resubmission, grade feedback, preference opt-out, archive/deletion, token rotation, account switching, sign-out, permission denied, and offline/closed app before deployment. Enable device token rotation registration and deduplication before public release.

## Update feed
A separate versioned feed is required for APK distribution. Publish only after an APK is signed and tested, and ensure the signing key is retained privately.
```json
{
  "packageName": "com.wordside.mobile.preview",
  "versionCode": 2,
  "versionName": "1.0.1-preview",
  "apk": "https://wordside.pages.dev/mobile/wordside-preview-2.apk",
  "sha256": "<64-character SHA-256 of the actual signed APK>"
}
```
Publish the APK before the feed, then test upgrade and preservation of sessions. The app validates host, SHA-256, package identity, signing certificate, and version before invoking Android's installer. User confirmation is required. Do not publish placeholder metadata.
