# Sourced by setup.sh and start.sh from the project root: decides where the models (7 GB) live.
# Codespaces has a small, nearly full disk for the project and a large empty one on /tmp, which may
# be wiped when the codespace stops: the models are then downloaded again on the next start.
free_mb() { df -Pm "$1" | awk 'NR==2 {print $4}'; }

mkdir -p .local-data
BIG="/tmp/prismora-$(id -u)"
if [ -n "${PRISMORA_MODELS:-}" ]; then
  MODELS="$PRISMORA_MODELS"
elif [ -f .local-data/models/.ready ]; then
  MODELS="$PWD/.local-data/models"
elif [ -f "$BIG/models/.ready" ] || { [ "$(free_mb .)" -lt 16000 ] && [ "$(free_mb /tmp)" -gt "$(($(free_mb .) + 2000))" ]; }; then
  MODELS="$BIG/models"
  mkdir -p -m 700 "$BIG"
  # /tmp is shared: never load models from a directory somebody else prepared.
  [ -O "$BIG" ] && [ ! -L "$BIG" ] || { echo "Le dossier $BIG appartient à un autre utilisateur."; exit 1; }
  export UV_CACHE_DIR="$BIG/uv"
else
  MODELS="$PWD/.local-data/models"
fi
mkdir -p "$MODELS"
export PRISMORA_DATA="$PWD/.local-data" HF_HOME="$MODELS" U2NET_HOME="$MODELS/u2net" HF_HUB_DISABLE_TELEMETRY=1 HF_HUB_DISABLE_XET=1
