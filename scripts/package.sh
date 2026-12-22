#!/bin/sh
# Build the delivery ZIP from the committed files.
set -eu

fail() {
  echo "package.sh: $1" >&2
  exit 1
}

[ "$#" -eq 1 ] && [ -n "$1" ] || fail 'Supply the output path. Usage: scripts/package.sh PATH.zip'
case "$1" in
  *.zip) ;;
  *) fail 'The output path must end in .zip.' ;;
esac
folder=$(dirname -- "$1")
[ -d "$folder" ] || fail "The output folder does not exist: $folder"
output="$(cd -- "$folder" && pwd)/$(basename -- "$1")"

cd -- "$(dirname -- "$0")/.."
changes=$(git status --porcelain) || fail 'Run this script from a Git checkout.'
[ -z "$changes" ] || fail 'The working tree has changes. Commit or remove them first.'

git archive --format=zip --prefix=zapp-qa-challenge/ --output="$output" HEAD -- . \
  ':(exclude)conductor' ':(exclude)deploy' ':(exclude).github' ':(exclude)scripts'
echo "Created $output from $(git rev-parse --short HEAD)."
