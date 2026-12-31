import sys
if not __debug__: sys.exit("Assertions required")
import os,hashlib,json,datetime,pathlib,re
env=os.environ
code=int(env["CODE"])
minimum=int(env["MINIMUM"])
apk=pathlib.Path(f"{code}.apk").read_bytes()
assert 1<=minimum<=code and 0<len(apk)<=60*1024**2 and len(env["NOTES"])<=1600
fingerprint=env["SIGNER_SHA256"].lower()
assert re.fullmatch("[0-9a-f]{64}",fingerprint)
print(json.dumps(dict(signerSha256=fingerprint,packageName="com.wordside.app",status="published",versionCode=code,minimum=minimum,versionName=env["VERSION"],releaseDate=datetime.date.today().isoformat(),notes=env["NOTES"],size=len(apk),sha256=hashlib.sha256(apk).hexdigest(),apk=f"https://wordside.pages.dev/mobile/{code}.apk")))
