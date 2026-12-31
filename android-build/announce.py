"""Only called after the public release manifest and package have been verified."""
import json,os,pathlib
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession
m=json.loads(pathlib.Path("latest.json").read_text())
old=int(os.environ["ANNOUNCE_FROM"])
assert 3<=old<m["versionCode"]
info=json.loads(os.environ["FIREBASE_SERVICE_ACCOUNT_JSON"])
assert info["project_id"]=="wordside-8c51b"
assert info["client_email"].endswith("@wordside-8c51b.iam.gserviceaccount.com")
credentials=service_account.Credentials.from_service_account_info(info,scopes=["https://www.googleapis.com/auth/firebase.messaging"])
session=AuthorizedSession(credentials)
message={"message":{"topic":f"wordside-android-v{old}","notification":{"title":"Wordside update available","body":f"Version {m['versionName']} is ready. Open Wordside to update."},"data":{"kind":"app_update","versionCode":str(m["versionCode"])},"android":{"priority":"high","notification":{"channel_id":"classroom"}}}}
response=session.post("https://fcm.googleapis.com/v1/projects/wordside-8c51b/messages:send",json=message,timeout=30)
if response.status_code!=200: raise RuntimeError(f"Firebase announcement failed (HTTP {response.status_code})")
print("Firebase accepted the version-specific update announcement.")
