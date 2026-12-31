import sys
if not __debug__: sys.exit("Assertions required")
from pathlib import Path
import os,json,re,shutil,base64
import xml.etree.ElementTree as ET
app=Path("android/app")
main=app/"src/main"
code=int(os.environ["CODE"])
name=os.environ["VERSION"]
assert 0<code<=2100000000 and re.fullmatch(r"\d+\.\d+\.\d+",name)
# Accept raw Android JSON or Base64 without trailing padding. Never print the value.
try:
 raw=os.environ["CONFIG"].strip()
 if raw.startswith("{"):
  cfg=json.loads(raw)
 else:
  encoded="".join(raw.split())
  decoded=base64.b64decode(encoded+"="*((-len(encoded))%4),validate=True)
  cfg=json.loads(decoded.decode("utf-8-sig"))
 if cfg["project_info"]["project_id"]!="wordside-8c51b" or not any(
  c.get("client_info",{}).get("android_client_info",{}).get("package_name")=="com.wordside.app"
  for c in cfg["client"]):
  raise ValueError()
except Exception:
 sys.exit("Invalid GOOGLE_SERVICES_JSON_BASE64: paste the complete Android google-services.json file or its Base64 value for wordside-8c51b / com.wordside.app. Do not use a service account key.")
(app/"google-services.json").write_text(json.dumps(cfg),encoding="utf-8")
def patch(file,pattern,value):
 s,n=re.subn(pattern,value,file.read_text(),count=1)
 assert n,pattern
 file.write_text(s)
patch(Path("android/variables.gradle"),r"minSdkVersion\s*=\s*\d+","minSdkVersion = 28")
gradle=app/"build.gradle"
patch(gradle,r"versionCode\s+\d+",f"versionCode {code}")
patch(gradle,r'versionName\s+"[^"]+"',f'versionName "{name}"')
patch(gradle,r"android\s*\{","android {\n    buildFeatures { buildConfig true }")
# The app itself uses FirebaseMessaging to subscribe to the installed-version topic.
patch(gradle,r"dependencies\s*\{",'dependencies {\n    implementation "com.google.firebase:firebase-messaging:24.1.0"')
for f in Path(".").glob("*.java"): shutil.copy(f,main/"java/com/wordside/app"/f.name)
ns="http://schemas.android.com/apk/res/android"
ET.register_namespace("android",ns)
a="{"+ns+"}"
file=main/"AndroidManifest.xml"
tree=ET.parse(file)
root=tree.getroot()
def add(parent,tag,**attrs):
 return ET.SubElement(parent,tag,{a+k:v for k,v in attrs.items()})
for perm in ["POST_NOTIFICATIONS","REQUEST_INSTALL_PACKAGES","RECORD_AUDIO","MODIFY_AUDIO_SETTINGS"]:
 add(root,"uses-permission",name="android.permission."+perm)
application=root.find("application")
for key in ["allowBackup","usesCleartextTraffic"]:application.set(a+key,"false")
add(application,"provider",name=".UpdateProvider",authorities="com.wordside.app.updates",exported="false",grantUriPermissions="true")
intent=add(application.find("activity"),"intent-filter")
add(intent,"action",name="android.intent.action.VIEW")
for cat in ["DEFAULT","BROWSABLE"]:add(intent,"category",name="android.intent.category."+cat)
add(intent,"data",scheme="com.wordside.app",host="auth",path="/callback")
shutil.copy("../assets/sky/owl.webp", main/"res/drawable/owl.webp")
for key in ["icon","roundIcon"]:application.set(a+key,"@drawable/owl")
tree.write(file,encoding="utf-8")
