set -euo pipefail
mkdir -p fixture
# Static HLS timelines make a seek back to segment zero detectable across rotation.
for spec in live:1000:240 audio:600:65 backup:1400:90; do
  IFS=: read -r name tone duration <<<"$spec"
  video=()
  if [[ $name != audio ]]; then
    video=(-f lavfi -i testsrc2=size=640x360:rate=25)
  fi
  ffmpeg -nostdin -loglevel error "${video[@]}" -f lavfi -i "sine=frequency=$tone:sample_rate=48000" \
    -t "$duration" -c:v libx264 -preset ultrafast -pix_fmt yuv420p -g 50 -c:a aac -b:a 128k \
    -hls_time 2 -hls_playlist_type vod "fixture/$name.m3u8"
done
