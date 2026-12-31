# Wordside Android · pre-release only

Bundled v94 HTML/CSS/JS uses Capacitor's local HTTPS origin. No remote server or remote bridge allowlist. Backend data stays live. Bundle changes require a signed APK to avoid remotely replacing code with native privileges. Keep the browser service worker separate. Check existing CORS policies for https://localhost on Edge and R2, and add com.wordside.app://auth/callback to the Supabase redirect list for PKCE. Test Google with a real device.

## Private build

1. If the workflow is stored here as a template, install it at .github/workflows/wordside-android.yml. Manual dispatch requires a workflow on the default branch. Use an isolated private build fork or a workflow-only PR before the site changes go live. Select the reviewed source branch. Restrict android-signing environment access to trusted reviewers and branches. Check runner minutes before starting.
2. Use matching Android client com.wordside.app in Firebase wordside-8c51b. In Windows PowerShell copy the configuration to your clipboard with
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\Downloads\google-services.json")) | Set-Clipboard
   Paste into GOOGLE_SERVICES_JSON_BASE64 in the GitHub environment. Clear clipboard. Never use Admin SDK JSON here.
3. Reuse the original signing key for existing installs. For a first release only, use JDK keytool with interactive prompts
   keytool -genkeypair -keystore wordside.jks -storetype JKS -alias wordside -keyalg RSA -keysize 3072 -validity 12000
   Back up the keystore and passwords separately in encrypted offline storage. Save its base64 as ANDROID_KEYSTORE_BASE64 using the command above with the absolute keystore path. Set ANDROID_STORE_PASSWORD, ANDROID_KEY_PASSWORD and ANDROID_KEY_ALIAS (wordside). Protect the certificate fingerprint independently with keytool -list -v -keystore wordside.jks. Losing this key prevents compatible updates.
4. Actions → Wordside Android → Run workflow. Start code 1, minimum 1. Download Wordside-Android and extract. Test the signed APK before publication. The workflow never publishes. Review and lock npm dependencies and pin Actions by digest before production.

## Notifications

Use an isolated staging database matching Wordside, review the additive migration and apply it once. Set a new random 32-byte MOBILE_DISPATCH in Edge secrets and Vault. Confirm FIREBASE_SERVICE_ACCOUNT_JSON is for wordside-notifications in wordside-8c51b with messaging send permission. Never print secret values. Deploy wordside-fcm with --no-verify-jwt since it validates user sessions internally or checks x-dispatch for server calls. POST {"action":"validate"} with x-dispatch from a trusted server. Require validated=true before enabling schedule.sql with pg_cron and pg_net. Replace its project URL for staging. Disable with select cron.unschedule('wordside-native') if needed. Browser push stays independent. Review original notice triggers for category coverage. Test foreground, background, stopped, denied, logout, multiple devices, account switching, enrollment changes, preferences and expired tokens. Delivery depends on OS restrictions. Generic notification content limits lock-screen disclosure. Review duplicate delivery on devices subscribed through both channels.

## Distribution after approval only

Use a separate empty private R2 bucket. Bind WORDSIDE_RELEASES to Pages and deploy the mobile route after approval. Confirm wordside.pages.dev is the intended domain before building. From extracted artifact directory run python /path/to/android-build/publish.py with recent boto3, aapt and apksigner on PATH, R2_ACCOUNT, RELEASE_BUCKET, SIGNER_SHA256 (trusted fingerprint without colons), AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY limited to that bucket. Keep assertions enabled. Never use student storage credentials. Verify latest.json and APK over HTTPS. Manifest trust depends on TLS and controlled bucket access. Test code 1 → 2 with the same signer, session, drafts, interrupted downloads, invalid hash, wrong signer, offline launch, optional and required updates, file upload, audio, keyboard, navigation and both roles. Keep minimum low until verified. Withdraw bad metadata and issue a corrected higher code with the same key. Never downgrade installed packages. Revert website separately. Preserve database records.

## Validation status

Local JS syntax and mock route tests passed. Python syntax and YAML parsed. No APK compilation, Firebase permission validation, migration, device testing, network delivery or production release verified. Review cold-start taps, OAuth, Android permissions, offline recovery, device token cleanup on network failure and mandatory update recovery before rollout. This is a development candidate.
