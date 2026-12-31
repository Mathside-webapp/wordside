set -eu
mkdir www
cp -R ../assets ../css ../js ../index.html ../version.json www/
sed -i 's|</head>|<script src="./bridge.js"></script></head>|' www/index.html
./node_modules/.bin/esbuild client.js --bundle --outfile=www/bridge.js
./node_modules/.bin/cap add android
./node_modules/.bin/cap sync android
python3 configure.py
cd android
bash gradlew --no-daemon assembleRelease
