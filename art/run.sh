#!/bin/sh
# Renders one layout. Usage: run.sh <layout> <out> <textures> <scale> <samples> <passes>
exec /Applications/Blender.app/Contents/MacOS/Blender -b -noaudio --python-exit-code 1 -P "$(dirname "$0")/box.py" -- "$@"
