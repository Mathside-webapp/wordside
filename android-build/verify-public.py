import hashlib,json,pathlib,time,urllib.request
expected=json.loads(pathlib.Path("latest.json").read_text())
base="https://wordside.pages.dev/mobile/"
for attempt in range(6):
    try:
        with urllib.request.urlopen(base+"latest.json",timeout=20) as response:
            live=json.load(response)
        assert live==expected, "Manifest is not the published release"
        assert live["apk"]==base+str(live["versionCode"])+".apk"
        with urllib.request.urlopen(live["apk"],timeout=60) as response:
            data=response.read(live["size"]+1)
        assert len(data)==live["size"] and hashlib.sha256(data).hexdigest()==live["sha256"]
        print("Published APK and manifest verified over HTTPS.")
        break
    except Exception:
        if attempt==5: raise
        time.sleep(10)
