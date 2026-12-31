# Android match playback checks

Push only qa/android-release-check. The build verifies the product parent and unchanged app tree before installing runner-only match data and generated HLS sources. It builds one fresh x86_64 APK with OTA off and checks the launch label against the QA commit. The app in the release commit contains no QA fixtures. Never merge this QA commit or distribute its APK.

Both API 35 and API 34 run the same APK with Swangle. Compare apk.sha256 and media.sha256 across the two evidence archives. The tests require actual motion, the same ExoPlayer and AudioTrack over pause and resume, fullscreen plus Back, 30 seconds after return, audio-only fallback, and an honest empty state. Separate recordings avoid encoding a rotation into a fixed-size clip. Every frame in the playing clips must show the pattern, including held pause images. The expected empty clip is checked separately. Screenshots and HTTP history are independent checks. The CSV timestamps come from the original MP4. Only the raw RGB transport uses sequential output timestamps.

## Prior observations

Run 52968917665 exercised the previous SurfaceView APK e3d64bc. It did not test this new build. Reanalysis of the two app.mp4 files yielded the following.

| Artifact | Renderer | Frames | Frames with zero colored rows |
|---|---|---:|---:|
| 18331019999 | Swangle | 1105 | 0 |
| 18330384819 | SwiftShader indirect | 1049 | 64 |

Both platform control traces showed 43 successful PixelCopy callbacks with 180 colored rows each. The paused positions remained at 21752 ms and 19921 ms respectively. Resetting the timing array after three samples caused 40 false count failures per control. The revised diagnostic requires exactly one new callback from the monitored process after each request, independent of the recording clock. It retains the pixel, state and alpha checks. The check-copy.py controls exercise zero, one and two callbacks. Probe.java, native.sh and probe.py are for independent diagnosis, outside the product acceptance run.

The evidence suggests renderer dependence. It cannot isolate the physical phone or establish availability of a live sporting event. The controlled fixtures contain no external stream or subscriber credentials.
