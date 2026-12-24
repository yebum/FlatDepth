#!/bin/bash
# 움직임 확인용: 영상 구간을 타일 한 장으로. bash film/strip.sh 영상 시작 길이 이름 [fps] [열x행]
ffmpeg -y -loglevel error -ss $2 -t $3 -i "$1" -vf "fps=${5:-6},scale=640:-1,tile=${6:-3x3}" -frames:v 1 -q:v 3 "_chk/$4.jpg"
