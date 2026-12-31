set -euo pipefail
# Use only Expo's public development template, never a user's signing credentials.
build="$ANDROID_HOME/build-tools/35.0.0"
jar="$ANDROID_HOME/platforms/android-35/android.jar"
work="$(mktemp -d)"
mkdir "$work/classes"
javac --release 8 -cp "$jar" -d "$work/classes" qa/SurfaceObserver.java
target="$PWD/apk/app-release.apk"
cd "$work"
file=$(npm pack --ignore-scripts --silent expo@58.1.5)
echo "0b7fdf04360bd8308ce8c5247e02c52b3cf34d1dd3366262a6a1be4920a84217  template.tgz" >template.sha256
tar -xOf "$file" package/template.tgz >template.tgz
sha256sum -c template.sha256
tar -xzf template.tgz package/android/app/debug.keystore
cat >AndroidManifest.xml <<'XML'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="qa.surface">
  <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35"/>
  <application android:hasCode="true" />
  <instrumentation android:name=".SurfaceObserver" android:targetPackage="com.uystudio.app246.qa"/>
</manifest>
XML
"$build/aapt2" link -I "$jar" --manifest AndroidManifest.xml -o raw.apk
"$build/d8" --min-api 26 --lib "$jar" --output . classes/qa/surface/*.class
zip -q raw.apk classes.dex
"$build/zipalign" 4 raw.apk aligned.apk
"$build/apksigner" sign --ks package/android/app/debug.keystore --ks-pass pass:android --out observer.apk aligned.apk
cert() { "$build/apksigner" verify --print-certs "$1" | grep '^Signer #1 certificate SHA-256 digest:'; }
test "$(cert observer.apk)" = "$(cert "$target")"
adb install observer.apk
