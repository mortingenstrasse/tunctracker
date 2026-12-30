# Rebuild

Use Python 3 with cryptography, Node 20+ and FFmpeg. Run in this directory.

1. Download Tunc-Tracker.apk from Releases and run mkdir -p build followed by unzip -p Tunc-Tracker.apk assets/bank.js > build/bank.js to extract the bundled library. To regenerate from the 309 PCM files in ~/Downloads/Sample run python3 pack.py.
2. Run python3 bundle.py, node src/check.cjs and node test-ui.cjs.
3. Run python3 android.py followed by python3 verify.py. This offline assembler builds the small WebView host, DEX, binary manifest and APK v2 signature. The private release key is kept outside this tree. If absent a new key is created. Keep the original key for in-place upgrades.
4. To reproduce the test song on macOS run the following commands.

```sh
cat build/bank.js src/model.js src/design.js src/dsp.js src/test.js > build/test.js
node build/test.js
ffmpeg -f f32le -ar 48000 -ac 2 -i build/demo.raw -c:a pcm_s24le build/Fault-Line.wav
```

The checks use a simulated DOM and audio input, structural package checks and a full offline audio render. They do not run Android ART or hardware. The private WAV sample collection and rendered tracks are excluded from the code license. Do not redistribute the bank without appropriate rights.
