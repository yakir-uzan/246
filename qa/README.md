# Capture isolation only

This branch tests the SHA-256 pinned SurfaceView APK built in run 52933005565 (QA e3d64bc, product 6e446d2). It does not build or validate the current main application. The Actions artifact must still be available. Push only qa/capture-246. Do not merge this branch. The original full release gate is still required.

Each renderer runs the real QA match screen and a separate small platform MediaPlayer app on the same HLS fixture. The latter bypasses React, Expo and Media3, reads SurfaceView pixels via PixelCopy, and toggles only the opacity of a black overlay between 0 and 89/255. The QA match uses its own controls, so that toggle changes icons too.

Compare capture timestamps in test.log with emulator.log (host monotonic seconds), screenshots, MP4 files and their frame CSVs. Video PTS ranges include recorder startup uncertainty. A held frame can span several samples. Do not infer exact single-frame alignment. A black screenshot remains a failure even if later captures recover.

* Good recorded picture with black screencaps suggests a capture-path issue.
* Black output in both apps with successful colored PixelCopy in the platform control points toward composition or capture downstream of decoding. The two recording paths share Android components.
* Black PixelCopy in the control suggests trouble earlier in the video pipeline. A failed copy is inconclusive.
* Compare visible, hidden, and restored controls before attributing any effect to opacity. A difference limited to the match app warrants isolating Media3 from Expo and the app separately.

The platform control is not an independent Media3 implementation. Neither emulator establishes behavior on a physical phone.
