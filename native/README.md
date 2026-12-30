# Wordside native Android — isolated preview, not production
This is native Android UI, Java platform Views, no WebView/browser or PWA. Android 9+ (API 28). It uses the existing Wordside publishable Supabase configuration and authenticated read-only access; an unaccepted account must finish the existing website's terms flow. Demo teacher/student accounts are local examples. The preview does not implement creation, submission, grading, R2 attachment viewing, Google OAuth, or all other web workflows. Do not distribute it as a production classroom replacement.

## Build
The command-line preview has been compiled with Android API 35, ECJ 3.39 and d8, zipaligned, separately signed, and signature-verified. See `preview-tools/build-preview.sh`. It deliberately excludes FCM and labels its native notification as local-only. It is not a full notification test.

For the FCM app use the Gradle project, install a JDK and Android SDK in CI (no Android Studio), register the appropriate package in the user's Firebase account, and configure `app/google-services.json` privately. The Firebase service and token registration wiring are included, but the backend endpoint and FCM delivery infrastructure have not been deployed. See `backend/MOBILE-PUSH.md`. Gradle dependency resolution was initiated but has not reached a successful complete build in this environment.

## Updates
The app checks a separate HTTPS mobile manifest on launch and manually, and verifies version, checksum, package name and signing certificate before Android's installer. There is no mobile manifest or updated APK published yet. A signed update cannot be tested end-to-end until the owner approves a feed and has a matching signing key. The preview signing key is isolated from production and not committed.
