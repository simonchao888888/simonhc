#!/bin/bash
# 做測試影片：示意人像＋每格編號條碼＋合成語音。用法：make.sh <輸出資料夾>
set -e; cd "$(dirname "$0")"; O=$1; mkdir -p "$O"
B=""; for i in $(seq 0 15); do B="$B,drawbox=x=$((220+i*40)):y=1000:w=40:h=44:color=white:t=fill:enable='gte(mod(n\\,$((2**(i+1))))\\,$((2**i)))'"; done
VF="[0:v]fps=30,format=yuv420p,drawbox=x=212:y=992:w=656:h=60:color=black:t=fill$B,noise=alls=5:allf=t[a];[1:v]scale=110:-1[m];[a][m]overlay=x=485+6*sin(2*PI*t/3):y='935+9*abs(sin(2*PI*t*2.3))'[v]"
one() { ffmpeg -v error -y -loop 1 -framerate 30 -i bg.png -loop 1 -framerate 30 -i mouth.png -i "$1" -filter_complex "$VF" -map '[v]' -map 2:a -c:a aac -b:a 160k -ar 48000 -ac 2 "${@:4}" -pix_fmt yuv420p -t "$3" "$O/$2"; }
one fin180.m4a t180.mp4 180 -af apad -c:v libx264 -preset ultrafast -b:v 10M -maxrate 14M -bufsize 20M -g 60 &
one house60.m4a hevc60.mov 59.3 -c:v libx265 -preset ultrafast -b:v 8M -tag:v hvc1 -x265-params log-level=error:keyint=60 &
wait; ls -la "$O"
