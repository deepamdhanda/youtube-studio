#!/bin/bash
# Small stand-in files for the tests (a few seconds long). Made once.
cd "$(dirname "$0")"; mkdir -p tmp/media; cd tmp/media; [ -f done ] && exit 0
ff() { ffmpeg -y -loglevel error "$@"; }
ff -f lavfi -i testsrc2=s=1280x720:r=24:d=6 -f lavfi -i sine=440:d=6 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest mini.mp4
ff -f lavfi -i testsrc2=s=720x1280:r=30:d=5 -f lavfi -i sine=300:d=5 -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest clip.mp4
ff -f lavfi -i sine=500:d=2 voice.mp3; i=0; for c in 1b2340 7a1f2b 14532d; do i=$((i+1)); ff -f lavfi -i color=0x$c:s=1280x720 -frames:v 1 thumb$i.jpg; done
ff -f lavfi -i color=0xffc93c:s=800x800 -frames:v 1 profile.png; ff -f lavfi -i color=0x1b2340:s=2560x1440 -frames:v 1 banner.jpg
printf '1\n00:00:00,000 --> 00:00:03,000\nNamaste\n' > mini.srt; touch done
