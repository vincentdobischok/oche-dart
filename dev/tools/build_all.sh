#!/bin/bash
# Baut beide Varianten: dev/dist/artifact.html (Claude-Artifact) und die PWA im Repo-Root (GitHub Pages).
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tools/build.py
python3 pwa/build-pwa.py --src dist/artifact.html
