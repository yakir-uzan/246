# Android release candidate

Product parent f78b9f4b706d6856b9c64098461619ffe7cd07a0 is based on f5536bec98a9bd805ecfea2d35c4b6d06dfdd8a4. The product retains the upstream loading animation, page and channel player changes and match selection logic. It applies the previous active-player control and SurfaceView changes only. This is a candidate, not a claim that it fixes physical devices.

## Running

Import the verified bundle and push the QA tip, without rewriting either commit, to qa/246-acceptance only. The workflow checks the parent, tests the clean application and creates an isolated APK. The fixture build disables Expo updates and external discovery. It does not modify the match screen or its playback engine. No APK from a previous run is reused.

One x86_64 APK runs on Swangle against three jobs. API 34 Google APIs and API 35 Google Play are acceptance jobs. API 35 Google APIs is a diagnostic control. All three enforce identical thresholds. A control failure stays visible and fails the run. Compare apk.sha256, media.sha256, image.txt and test-config.txt before interpreting differences. Inspect the per-frame CSVs, recordings, UI dumps, AudioTrack state and recorded audio. No deployment is included.

## Prior evidence only

Run 53013478746 tested an older APK (75d4becce5cdf549da5474481faf5d6846246c90c48c55f90225e1c2bdd936d1). Both images reported c2.goldfish.h264.decoder. These are the observations within the comparison.json analysis windows.

| API 35 image | Build | App missing | Platform missing | Observed app missing | Invalid direct reads |
|---|---|---:|---:|---:|---:|
| Google Play | AE3A.240806.036 / 12592187 | 0/1065 | 0/732 | 0/926 | 0/969 |
| Google APIs | AE3A.240806.043 / 12960925 | 58/944 | 0/719 | 55/917 | 41/938 |

All 41 invalid reads on Google APIs returned PixelCopy.SUCCESS (0), zero colored rows, alpha 1.0, shown true, and unchanged view ID 76533677. Raw CSVs include extra reads outside the analysis window. The callback stores counts, not bitmaps. The four failed app screenshots had 99.77% black pixels in the video rectangle. All 41 read completions were within 13 ms of a host graphics error under the estimated clock offset (uncertainty about 30 ms). Temporal overlap is not frame identity. The platform control was unaffected on both images. This is evidence of a rendering-path dependency, not proof of a specific decoder defect, an Expo defect, or a phone fix.

## Optional physical check

Use a disposable checkout of this QA tip. Repeat the workflow's QA preparation and prebuild steps, changing only the Gradle ABI to arm64-v8a. Install only the isolated QA package on the affected Android 15 phone. Use qa/media.sh on the host and serve fixture on loopback port 8765 with adb reverse tcp:8765 tcp:8765. Use the QA menu for stable, audio and empty. Turn the phone physically rather than using emulator sensor commands. Capture an external camera view of the display alongside screen recording, device model, build fingerprint, decoder and AudioTrack state. Check pause for 9 seconds, resume, fullscreen, Back, 30 seconds of motion after return, audio-only fallback and the empty message. This uses synthetic media. A live event still needs separate authorized verification.
