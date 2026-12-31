set -euo pipefail
sdk="$ANDROID_HOME"
build="$sdk/build-tools/35.0.0"
jar="$sdk/platforms/android-35/android.jar"
work="$(mktemp -d)"
trap 'rm -f "$work/probe.jks"' EXIT
mkdir "$work/classes"
javac --release 8 -cp "$jar" -d "$work/classes" qa/Probe.java
cd "$work"
cat >AndroidManifest.xml <<'XML'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="qa.capture">
  <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35"/>
  <uses-permission android:name="android.permission.INTERNET"/>
  <application android:usesCleartextTraffic="true" android:theme="@android:style/Theme.Material.NoActionBar">
    <activity android:name=".Probe" android:exported="true"/>
  </application>
</manifest>
XML
"$build/aapt2" link -I "$jar" --manifest AndroidManifest.xml -o raw.apk
"$build/d8" --min-api 26 --lib "$jar" --output . classes/qa/capture/*.class
zip -q raw.apk classes.dex
"$build/zipalign" 4 raw.apk aligned.apk
export QA_PASS="$(openssl rand -hex 16)"
keytool -genkeypair -alias qa -keyalg RSA -validity 2 -keystore probe.jks -storepass:env QA_PASS -dname CN=QA
"$build/apksigner" sign --ks probe.jks --ks-pass env:QA_PASS --out probe.apk aligned.apk
adb install probe.apk
