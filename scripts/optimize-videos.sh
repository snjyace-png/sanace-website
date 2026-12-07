#!/bin/bash
set -uo pipefail

cd "$(dirname "$0")/.."

SRC_DIR="work/media"
BACKUP_DIR="backups/media-originals"

mkdir -p "$BACKUP_DIR"

files=()
while IFS= read -r -d '' f; do
  files+=("$f")
done < <(find "$SRC_DIR" -type f -iname "*.mp4" -print0)

echo "Found ${#files[@]} mp4 files."

for file in "${files[@]}"; do
  rel="${file#"$SRC_DIR"/}"
  backup_path="$BACKUP_DIR/$rel"
  tmp_file="${file}.tmp.mp4"

  if [ -f "$backup_path" ]; then
    echo "skip (already optimized): $file"
    continue
  fi

  if [ ! -f "$file" ]; then
    echo "skip (missing): $file"
    continue
  fi

  before=$(stat -f%z "$file")

  if ! ffmpeg -y -i "$file" \
    -vcodec libx264 -crf 28 -preset slow \
    -vf "scale='min(1280,iw)':-2" \
    -movflags +faststart \
    -acodec aac -b:a 128k \
    "$tmp_file" -loglevel error; then
    echo "ffmpeg FAILED on: $file"
    rm -f "$tmp_file"
    continue
  fi

  after=$(stat -f%z "$tmp_file")

  if [ "$after" -lt "$before" ]; then
    mkdir -p "$(dirname "$backup_path")"
    cp "$file" "$backup_path"
    mv "$tmp_file" "$file"
    echo "$file: ${before}B -> ${after}B"
  else
    echo "no improvement, kept original: $file"
    rm -f "$tmp_file"
  fi
done

echo "Done."
