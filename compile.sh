#!/bin/bash
set -eu
export JAVA_HOME=${JAVA_HOME:-/opt/homebrew/opt/openjdk/libexec/openjdk.jdk/Contents/Home}
SDK=${ANDROID_HOME:-/tmp/ttsdk}
B=${BUILD_TOOLS:-$SDK/android-15}
A=${ANDROID_JAR:-$SDK/android-35/android.jar}
NDK=${NDK_BIN:-$SDK/android-ndk-r28c/toolchains/llvm/prebuilt/darwin-x86_64/bin}
export PATH="$JAVA_HOME/bin:$B:$PATH"
mkdir -p out/{classes,lib/arm64-v8a,dex}
"$NDK/aarch64-linux-android29-clang++" -std=c++17 -O3 -fPIC -shared -static-libstdc++ -Wl,-z,max-page-size=16384 -Wl,--no-undefined -s Engine.cpp -laaudio -o out/lib/arm64-v8a/libtunc.so
if [ "${1:-}" = engine ]; then exit; fi
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$A:$B/core-lambda-stubs.jar" -d out/classes Bridge.java Defs.java Song.java Main.java Panel.java
jar cf out/classes.jar -C out/classes .
d8 --min-api 29 --lib "$A" --output out/dex out/classes.jar
aapt2 link --manifest AndroidManifest.xml -I "$A" -A out/assets -o out/base.apk
(cd out; zip -q base.apk lib/arm64-v8a/libtunc.so; cd dex; zip -q ../base.apk classes.dex)
zipalign -P 16 -f 4 out/base.apk out/aligned.apk
K=${TUNC_KEYS:-../../TuncTracker-Signing}
openssl pkcs8 -in "$K/release.pem" -topk8 -nocrypt -outform DER | apksigner sign --key /dev/stdin --cert "$K/certificate.der" --out Tunc-Tracker.apk out/aligned.apk
apksigner verify --verbose --print-certs Tunc-Tracker.apk
