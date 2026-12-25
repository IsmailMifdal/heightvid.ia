#!/usr/bin/env bash
# Installs everything the local mode needs (Debian/Ubuntu, Codespaces). Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."
SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo"

missing=()
command -v ffmpeg >/dev/null || missing+=(ffmpeg)
command -v espeak-ng >/dev/null || missing+=(espeak-ng)
ls /usr/lib/postgresql/*/bin/initdb >/dev/null 2>&1 || missing+=(postgresql)
if [ ${#missing[@]} -gt 0 ]; then
  echo "→ Installation de : ${missing[*]}"
  # Images often ship third-party repositories (Yarn in Codespaces) whose signature has expired.
  # They make the whole update fail although the system's own lists were refreshed: carry on, and
  # let the installation below fail if something is really missing.
  $SUDO apt-get update -qq || echo "  (un dépôt tiers a été ignoré)"
  $SUDO apt-get install -y -qq "${missing[@]}" fonts-dejavu-core >/dev/null
fi

if [ ! -f .local-data/venv/.ready ]; then
  echo "→ Installation des bibliothèques d'IA (plusieurs minutes)"
  mkdir -p .local-data
  command -v uv >/dev/null || python3 -m pip install -q --user uv
  UV="$(command -v uv || echo "$HOME/.local/bin/uv")"
  "$UV" venv -q --clear --python "${PRISMORA_PYTHON:-3.11}" .local-data/venv
  if [ "${PRISMORA_FAKE:-}" = 1 ]; then
    "$UV" pip install -q --python .local-data/venv/bin/python pillow numpy
  else
    # The CPU build of torch saves several GB; fall back to the default one.
    "$UV" pip install -q --python .local-data/venv/bin/python "$(grep ^torch== local/requirements.txt)" --index-url https://download.pytorch.org/whl/cpu \
      || "$UV" pip install -q --python .local-data/venv/bin/python "$(grep ^torch== local/requirements.txt)"
    "$UV" pip install -q --python .local-data/venv/bin/python -r local/requirements.txt pip
  fi
  touch .local-data/venv/.ready
fi

if [ "${PRISMORA_FAKE:-}" != 1 ] && [ ! -f .local-data/models/.ready ]; then
  echo "→ Téléchargement des modèles (environ 7 Go)"
  (cd local && PRISMORA_DATA="$PWD/../.local-data" HF_HOME="$PWD/../.local-data/models" U2NET_HOME="$PWD/../.local-data/models/u2net" HF_HUB_DISABLE_TELEMETRY=1 HF_HUB_DISABLE_XET=1 HF_HUB_DISABLE_PROGRESS_BARS=1 ../.local-data/venv/bin/python download.py)
  touch .local-data/models/.ready
fi

echo "→ Préparation du site"
npm ci --silent --no-audit --no-fund
npx vite build >/dev/null
echo "✓ Installation terminée"
