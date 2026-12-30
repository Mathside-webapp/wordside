#!/usr/bin/env bash
# Requires Android API 35 command-line SDK, ECJ 3.39, Java runtime, zip, and a securely retained preview keystore.
# This is an explicitly non-FCM preview build. Use Gradle for the production Firebase build.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
: "${ANDROID_SDK_ROOT:?set SDK path}" "${ECJ_JAR:?set ECJ jar}" "${PREVIEW_KEYSTORE:?set preview key path}" "${PREVIEW_PASSWORD_FILE:?set password file path}"
BT="$ANDROID_SDK_ROOT/build-tools/35.0.0"
JAR="$ANDROID_SDK_ROOT/platforms/android-35/android.jar"
B="$(mktemp -d)";trap 'rm -rf "$B"' EXIT
mkdir -p "$B"/{gen,classes,dex}
python3 - "$ROOT" "$B" <<'PY'
from pathlib import Path
import sys,re
root,b=map(Path,sys.argv[1:])
s=(root/'app/src/main/AndroidManifest.xml').read_text().replace('<manifest xmlns:', '<manifest package="com.wordside.mobile.preview" xmlns:',1).replace('${applicationId}','com.wordside.mobile.preview')
s=re.sub(r'\s*<service android:name="\.WordsideMessaging".*?</service>','',s,flags=re.S)
s=s.replace('android:name=".MainActivity"','android:name="com.wordside.mobile.MainActivity"').replace('android:name=".UpdateProvider"','android:name="com.wordside.mobile.UpdateProvider"')
(b/'AndroidManifest.xml').write_text(s)
PY
cat > "$B/gen/BuildConfig.java" <<'JAVA'
package com.wordside.mobile;
public final class BuildConfig {public static final int VERSION_CODE=1;public static final String VERSION_NAME="1.0.0-preview";}
JAVA
"$BT/aapt2" compile --dir "$ROOT/app/src/main/res" -o "$B/res.zip"
"$BT/aapt2" link -o "$B/base.apk" --manifest "$B/AndroidManifest.xml" -I "$JAR" --java "$B/gen" --custom-package com.wordside.mobile --min-sdk-version 28 --target-sdk-version 35 --version-code 1 --version-name 1.0.0-preview -A "$ROOT/app/src/main/assets" "$B/res.zip"
find "$ROOT/app/src/main/java" -name '*.java' ! -name 'WordsideMessaging.java' ! -name 'PushBridge.java' > "$B/files.txt"
find "$B/gen" -name '*.java' >> "$B/files.txt"
echo "$ROOT/preview-tools/PushBridge.java" >> "$B/files.txt"
java -jar "$ECJ_JAR" -1.8 -proc:none -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d "$B/classes" @"$B/files.txt"
(cd "$B/classes" && zip -qr "$B/classes.jar" .)
"$BT/d8" --min-api 28 --lib "$JAR" --output "$B/dex" "$B/classes.jar"
(cd "$B/dex" && zip -q -j "$B/base.apk" classes.dex)
"$BT/zipalign" -f 4 "$B/base.apk" "$B/aligned.apk"
"$BT/apksigner" sign --ks "$PREVIEW_KEYSTORE" --ks-key-alias wordside-preview --ks-pass "file:$PREVIEW_PASSWORD_FILE" --out "${1:-Wordside-Preview.apk}" "$B/aligned.apk"
"$BT/apksigner" verify --verbose "${1:-Wordside-Preview.apk}"
