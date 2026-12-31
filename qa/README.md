# API 35 playback isolation

The workflow runs on a push to qa/verify-35. It tests the existing APK from Actions run 52970774613, artifact 18333395978, SHA-256 75d4becce5cdf549da5474481faf5d6846246c90c48c55f90225e1c2bdd936d1. Both original evidence archives have that digest and identical media manifests. When the artifact expires, stop and identify a new baseline. Do not substitute a different build.

Product e51d1892935f3737b1e6d7a46e5570d2fd8c79c0 was based on 3682150a3a7ee1f91ac0d1f498605151917a26c5. The current main has moved, including loading UI and stream matching changes. The diagnostic commit leaves current app code untouched. It neither tests current main nor authorizes deployment. Keep the complete product acceptance checks separate.

## Existing evidence

* API 34 (18334370266) passed all player scenarios. The 1295 inline, 188 landscape, 1068 returned and 249 backup frames had no zero-row failures.
* API 35 (18332493589) stopped during initial playback. Independently decoding inline.mp4 reproduced 19 zero-row frames of 314. The first was index 11. Indices 31 through 303 repeat every 16 frames.
* Aligning the first zero-row PTS with the first invalid color buffer error inside the recording bounds gives a host offset of 470.464210011 seconds. The other 18 samples map to distinct errors with at most 8.592 ms absolute residual. This is an inferred alignment, not independent clock synchronization. It implicates the graphics path but cannot locate the fault on its own.
* To reproduce, put the three original github-actions-artifact-ID.zip archives together and run python3 qa/replay.py DIR timing.csv.

## Controlled comparison

Swangle is fixed on both API 35 Google APIs and Google Play images. Compare image.txt and the actual decoder in logcat. The cases run sequentially on each device with the same original synthetic HLS.

1. Original APK without observer.
2. Minimal platform MediaPlayer with direct PixelCopy and an independently toggled dim layer.
3. Original APK with a separate Android test instrumentation package observing the actual SurfaceView. The observer uses the matching public Expo development template certificate and verifies it against the pinned QA APK. No APK is patched or re-signed. PixelCopy has observer overhead and is asynchronous.

Review comparison.json, surface.csv, the screen recordings, screenshots and emulator.log. A colored direct copy overlapping a black screenshot implicates composition or capture, subject to the clock uncertainty. A successful but black direct copy suggests an earlier pipeline fault. A nonzero PixelCopy result is an inconclusive read. Gaps are reported. Concurrent samples are not guaranteed to be the same source frame. A failure also seen on platform MediaPlayer reduces the likelihood of an Expo-specific cause. All failed samples remain failures.

For physical confirmation, build the same controlled test for arm64 Android 15 on the affected device. Record model, OS build, decoder and build SHA. Compare an external camera view of the display with the recording and player events through pause, resume, rotation, Back and 30 seconds after return. Check audio-only fallback and the empty state separately. The x86_64 APK is for emulators. A live match requires independent verification with an authorized provider.
