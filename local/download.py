"""Fetches the models one at a time, resuming when Hugging Face asks to slow down (HTTP 429)."""
import errno
import os
import shutil
import sys
import time

from huggingface_hub import snapshot_download

import engines


def cutout() -> None:
    """rembg compiles code on its first import, for minutes: do it now, not on the first click."""
    from rembg import new_session

    new_session()


def disk_full(err: BaseException | None) -> bool:
    while err:
        if isinstance(err, OSError) and err.errno == errno.ENOSPC:
            return True
        err = err.__cause__ or err.__context__
    return False



WANTED: list[tuple] = [
    ("images", engines.IMAGE_MODEL, ["*.json", "*.txt", "*.model", "unet/diffusion_pytorch_model.fp16.safetensors", "vae/diffusion_pytorch_model.fp16.safetensors", "text_encoder/model.fp16.safetensors"]),
    ("voix", "hexgrad/Kokoro-82M", ["config.json", "*.pth", *[f"voices/{name}.pt" for _, name in engines.VOICES.values()]]),
    ("sous-titres", f"Systran/faster-whisper-{engines.WHISPER_MODEL}", None),
    ("scripts", engines.TEXT_MODEL, None),
    ("détourage", "rembg, u2net", cutout),
]

for label, repo, patterns in WANTED:
    for attempt in range(8):
        try:
            started = time.time()
            if callable(patterns):
                patterns()
            else:
                snapshot_download(repo, allow_patterns=patterns, max_workers=2)
            print(f"  ✓ {label} ({repo}) en {time.time() - started:.0f} s", flush=True)
            break
        except Exception as err:  # noqa: BLE001 - network trouble of any kind: wait and resume
            if disk_full(err):
                where = os.environ["HF_HOME"]
                sys.exit(f"Disque plein pendant « {label} » : {shutil.disk_usage(where).free // 10**6} Mo libres dans {where}. Libérez de la place, puis relancez : bash local/start.sh")
            wait = min(15 * (attempt + 1), 60)
            print(f"  … {label} : {type(err).__name__}, nouvel essai dans {wait} s", flush=True)
            time.sleep(wait)
    else:
        sys.exit(f"Téléchargement impossible : {repo}")
