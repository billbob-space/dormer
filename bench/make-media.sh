#!/bin/sh
# make-media.sh [video]: generates the fake server's images with ffmpeg; with "video", also its silent films (about 700 MB, for a real TV)
set -e; cd "$(dirname "$0")"; mkdir -p media; cd media
f() { ffmpeg -v error -y "$@"; }
for i in 1 2 3 4 5 6 7 8; do f -f lavfi -i "gradients=s=480x720:seed=$i:n=3" -frames:v 1 -q:v 3 p$i.jpg; done
f -f lavfi -i "gradients=s=1920x1080:seed=9:n=4" -frames:v 1 -q:v 4 backdrop.jpg
f -f lavfi -i "testsrc=size=320x180:rate=1:duration=100" -vf tile=10x10 -frames:v 1 -q:v 5 trick.jpg
[ "$1" = video ] || exit 0
film() { f -f lavfi -i "testsrc2=size=1920x1080:rate=24:duration=$1" -f lavfi -i "anullsrc=r=48000:cl=stereo:d=$1" -f lavfi -i "anullsrc=r=48000:cl=5.1:d=$1" -map 0 -map 1 -map 2 -c:v libx264 -profile:v high -level 4.1 -preset veryfast -b:v 4M -g 48 -pix_fmt yuv420p -c:a:0 aac -c:a:1 ac3 "$2"; }
film 1200 silent.mkv; film 60 short.mkv
head -c 3000000 /dev/zero > broken.mkv
mkdir -p hls; f -i silent.mkv -t 600 -map 0:0 -map 0:1 -c copy -f hls -hls_time 4 -hls_list_size 0 -hls_playlist_type vod -hls_segment_filename hls/s%03d.ts hls/main.m3u8
