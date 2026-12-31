set -eu
mkdir www
cp -R ../assets ../css ../js ../index.html ../version.json ../app.webmanifest www/
python3 - <<'PY'
from pathlib import Path
p=Path("www/index.html")
s=p.read_text()
assert s.count("</head>")==1, "Explicit head required for native bridge"
s=s.replace("</head>",'<script src="./bridge.js"></script></head>')
assert s.index('src="./bridge.js"')<s.index('src="./js/app.js')
p.write_text(s)
PY
./node_modules/.bin/esbuild client.js --bundle --outfile=www/bridge.js
./node_modules/.bin/cap add android
./node_modules/.bin/cap sync android
python3 configure.py
cd android
bash gradlew --no-daemon assembleRelease
