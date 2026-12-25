"""Open models and ffmpeg recipes standing in for the fal.ai endpoints the site calls.

Everything runs on a CPU. The point is to test the site for free, not to match fal's quality.
Models are downloaded from Hugging Face on first use:
  images     stabilityai/sd-turbo
  voice      hexgrad/Kokoro-82M (French voice ff_siwis)
  subtitles  Systran/faster-whisper-small
  scripts    Qwen/Qwen3-1.7B
Music and sound effects are synthesised placeholders; clips are a camera move over the picture.
"""
import difflib
import gc
import json
import math
import os
import re
import subprocess
import threading
import uuid
import wave
from pathlib import Path

DATA = Path(os.environ.get("PRISMORA_DATA", ".local-data")).resolve()
MEDIA = DATA / "media"
MEDIA.mkdir(parents=True, exist_ok=True)
# Set to 1 to skip the models and use drawn placeholders (tests without any download).
FAKE = os.environ.get("PRISMORA_FAKE") == "1"

IMAGE_MODEL = os.environ.get("PRISMORA_IMAGE_MODEL", "stabilityai/sd-turbo")
TEXT_MODEL = os.environ.get("PRISMORA_TEXT_MODEL", "Qwen/Qwen3-1.7B")
WHISPER_MODEL = os.environ.get("PRISMORA_WHISPER_MODEL", "small")

SIZES = {
    "square_hd": (1024, 1024), "square": (512, 512), "portrait_4_3": (768, 1024), "portrait_16_9": (576, 1024),
    "landscape_4_3": (1024, 768), "landscape_16_9": (1024, 576),
}
RATIOS = {"1:1": (1024, 1024), "3:4": (768, 1024), "4:3": (1024, 768), "16:9": (1024, 576), "9:16": (576, 1024), "4:5": (816, 1024), "5:4": (1024, 816)}


class EngineError(Exception):
    """Shown to the user as the model's refusal."""


def new_file(ext: str) -> Path:
    return MEDIA / f"{uuid.uuid4().hex}.{ext}"


def run(*args) -> str:
    p = subprocess.run([str(a) for a in args], capture_output=True, text=True)
    if p.returncode != 0:
        raise EngineError(f"{args[0]}: {p.stderr.strip()[-300:]}")
    return p.stdout


def ffmpeg(*args) -> None:
    run("ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args)


def probe(path: Path) -> dict:
    return json.loads(run("ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", path))


def duration(path: Path) -> float:
    return float(probe(path)["format"]["duration"])


# ---------------------------------------------------------------- models, loaded on demand

_heavy: dict = {}
_lock = threading.Lock()


def heavy(name: str, load):
    """Keeps a single large model in memory: a 16 GB machine cannot hold them all."""
    with _lock:
        if name not in _heavy:
            _heavy.clear()
            gc.collect()
            _heavy[name] = load()
        return _heavy[name]


_light: dict = {}


def light(name: str, load):
    if name not in _light:
        _light[name] = load()
    return _light[name]


# ---------------------------------------------------------------- pictures

def target_size(p: dict, default=(1024, 1024)) -> tuple[int, int]:
    size = p.get("image_size")
    if isinstance(size, dict):
        return int(size.get("width", 512)), int(size.get("height", 512))
    if isinstance(size, str) and size in SIZES:
        return SIZES[size]
    return RATIOS.get(p.get("aspect_ratio", ""), default)


def working_size(w: int, h: int, area: int = 512 * 640) -> tuple[int, int]:
    """sd-turbo was trained around 512 px: draw near that size, then enlarge."""
    k = math.sqrt(area / (w * h))
    return max(256, round(w * k / 64) * 64), max(256, round(h * k / 64) * 64)


def _placeholder(prompt: str, w: int, h: int):
    import hashlib

    from PIL import Image, ImageDraw

    d = hashlib.sha256(prompt.encode()).digest()
    img = Image.linear_gradient("L").resize((w, h))
    img = Image.merge("RGB", [img.point(lambda v, a=d[i], b=d[i + 3]: (a * (255 - v) + b * v) // 255) for i in range(3)])
    ImageDraw.Draw(img).text((20, 20), prompt[:60], fill="white")
    return img


def _text2img():
    import torch
    from diffusers import AutoPipelineForText2Image

    # Half-precision files are half the download; a CPU then computes in full precision.
    pipe = AutoPipelineForText2Image.from_pretrained(IMAGE_MODEL, variant="fp16", torch_dtype=torch.float32)
    pipe.set_progress_bar_config(disable=True)
    return pipe


def text_to_image(prompt: str, w: int, h: int):
    from PIL import Image

    if FAKE:
        return _placeholder(prompt, w, h)
    ww, hh = working_size(w, h)
    pipe = heavy("image", _text2img)
    img = pipe(prompt=prompt, width=ww, height=hh, num_inference_steps=2, guidance_scale=0.0).images[0]
    return img.resize((w, h), Image.LANCZOS)


def image_to_image(source: Path, prompt: str, strength: float, mask: Path | None = None):
    from PIL import Image

    src = Image.open(source).convert("RGB")
    if FAKE:
        out = _placeholder(prompt, *src.size)
    else:
        from diffusers import AutoPipelineForImage2Image

        ww, hh = working_size(*src.size)
        pipe = AutoPipelineForImage2Image.from_pipe(heavy("image", _text2img))
        steps = max(2, math.ceil(2 / strength))
        out = pipe(prompt=prompt, image=src.resize((ww, hh)), strength=strength, num_inference_steps=steps, guidance_scale=0.0).images[0].resize(src.size, Image.LANCZOS)
    if mask:
        out = Image.composite(out, src, Image.open(mask).convert("L").resize(src.size))
    return out


def save_image(img, ext="png") -> Path:
    path = new_file(ext)
    img.save(path)
    return path


# ---------------------------------------------------------------- clips

MOVES = [
    "z='min(1+0.0016*on,1.2)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'",
    "z='max(1.2-0.0016*on,1)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'",
    "z=1.15:x='(iw-iw/zoom)*on/120':y='ih/2-(ih/zoom/2)'",
    "z=1.15:x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*(1-on/120)'",
]


def animate(image: Path, prompt: str, seconds: float, w: int, h: int) -> Path:
    out = new_file("mp4")
    move = MOVES[sum(prompt.encode()) % len(MOVES)]
    big = f"scale={w * 2}:{h * 2}:force_original_aspect_ratio=increase,crop={w * 2}:{h * 2}"
    ffmpeg("-i", image, "-vf", f"{big},zoompan={move}:d={round(seconds * 24)}:s={w}x{h}:fps=24", "-frames:v", round(seconds * 24), "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", out)
    return out


# ---------------------------------------------------------------- sound

RATE = 24000


# What each generated voice file says: lets the subtitles use the exact text.
SPOKEN: dict[str, str] = {}


def write_wav(samples, rate=RATE) -> Path:
    import numpy as np

    path = new_file("wav")
    with wave.open(str(path), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        f.writeframes((np.clip(samples, -1, 1) * 32767).astype("<i2").tobytes())
    return path


VOICES = {"french": ("f", "ff_siwis"), "english": ("a", "af_heart"), "spanish": ("e", "ef_dora"), "italian": ("i", "if_sara"), "portuguese": ("p", "pf_dora")}


def speak(text: str, voice: str) -> Path:
    import numpy as np

    if FAKE:
        t = np.arange(int(RATE * max(0.6, len(text) / 15))) / RATE
        return write_wav(0.3 * np.sin(2 * np.pi * 180 * t) * (np.sin(2 * np.pi * 3 * t) > -0.3))
    from kokoro import KPipeline

    if voice in ("german", "dutch", "arabic"):
        raise EngineError("cette langue n’existe pas en mode local")
    # ElevenLabs speaker names have no local counterpart: they all read in French.
    lang, name = VOICES.get(voice, VOICES["french"])
    pipe = light(f"tts-{lang}", lambda: KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M"))
    chunks = [np.asarray(r.audio) for r in pipe(text, voice=name) if r.audio is not None]
    if not chunks:
        raise EngineError("la voix locale n’a rien produit")
    path = write_wav(np.concatenate(chunks))
    SPOKEN[path.name] = text
    return path


def music(prompt: str, seconds: float) -> Path:
    """Soft four-chord pad: only there to check timing and volume."""
    import numpy as np

    t = np.arange(int(RATE * seconds)) / RATE
    root = 196.0 * 2 ** ((sum(prompt.encode()) % 7) / 12)
    out = np.zeros_like(t)
    bar = 2.4
    for start in range(math.ceil(seconds / bar)):
        shift = [0, -4, 3, -2][start % 4]
        local = t - start * bar
        env = np.clip(local / 0.3, 0, 1) * np.exp(-np.clip(local, 0, None) / 1.6) * (local >= 0) * (local < bar + 1)
        for semitone in (0, 4 if shift in (3, -4) else 3, 7, 12):
            out += 0.12 * env * np.sin(2 * np.pi * root * 2 ** ((shift + semitone) / 12) * t)
    return write_wav(out)


def sound_effect(prompt: str, seconds: float) -> Path:
    import numpy as np

    n = int(RATE * seconds)
    noise = np.random.default_rng(sum(prompt.encode())).normal(size=n)
    smooth = np.convolve(noise, np.ones(24) / 24, mode="same")
    return write_wav(0.6 * smooth * np.linspace(1, 0.1, n))


def loudnorm(source: Path, target: float) -> Path:
    out = new_file("wav")
    ffmpeg("-i", source, "-af", f"loudnorm=I={target}:TP=-2", "-ar", RATE, out)
    return out


# ---------------------------------------------------------------- editing

def compose(tracks: list[dict], find) -> Path:
    """Same contract as fal's ffmpeg-api/compose: one visual track, any number of audio tracks."""
    visual = next(t for t in tracks if t["type"] in ("video", "image"))
    sounds = [k for t in tracks if t["type"] == "audio" for k in t["keyframes"]]
    first = next(s for s in probe(find(visual["keyframes"][0]["url"]))["streams"] if s["codec_type"] == "video")
    w, h = first["width"] // 2 * 2, first["height"] // 2 * 2
    args, graph = [], []
    for i, k in enumerate(visual["keyframes"]):
        s = k["duration"] / 1000
        args += ["-i", find(k["url"])]
        graph.append(f"[{i}:v]fps=24,scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},setsar=1,tpad=stop_mode=clone:stop_duration={s},trim=duration={s},setpts=PTS-STARTPTS[v{i}]")
    n = len(visual["keyframes"])
    graph.append("".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[v]")
    total = max((k["timestamp"] + k["duration"]) / 1000 for k in visual["keyframes"])
    for j, k in enumerate(sounds):
        args += ["-i", find(k["url"])]
        graph.append(f"[{n + j}:a]atrim=duration={k['duration'] / 1000},asetpts=PTS-STARTPTS,aresample=48000,adelay={k['timestamp']}:all=1[a{j}]")
    maps = ["-map", "[v]"]
    if sounds:
        graph.append("".join(f"[a{j}]" for j in range(len(sounds))) + f"amix=inputs={len(sounds)}:normalize=0,apad[a]")
        maps += ["-map", "[a]", "-c:a", "aac", "-b:a", "160k"]
    out = new_file("mp4")
    ffmpeg(*args, "-filter_complex", ";".join(graph), *maps, "-t", total, "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out)
    SPOKEN[out.name] = " ".join(SPOKEN[f.name] for f in (find(k["url"]) for k in sorted(sounds, key=lambda k: k["timestamp"])) if f.name in SPOKEN)
    return out


def correct(heard: list[tuple[float, float, str]], text: str) -> list[tuple[float, float, str]]:
    """Keeps the timing that was heard and the words that were written."""
    written = [w for w in text.split() if re.search(r"\w", w)]
    if not written or not heard:
        return heard
    bare = lambda w: re.sub(r"\W", "", w).lower()  # noqa: E731
    out = []
    for tag, a, b, c, d in difflib.SequenceMatcher(None, [bare(w) for *_, w in heard], [bare(w) for w in written], autojunk=False).get_opcodes():
        if tag == "delete":
            continue
        if tag == "insert":  # never heard: share the end of the previous word
            start = out[-1][1] if out else heard[0][0]
            end = heard[a][0] if a < len(heard) else start + 0.3 * (d - c)
        else:
            start, end = heard[a][0], heard[b - 1][1]
        if b - a == d - c:
            out += [(heard[a + i][0], heard[a + i][1], written[c + i]) for i in range(d - c)]
        else:
            step = max(end - start, 0.05) / (d - c)
            out += [(start + i * step, start + (i + 1) * step, written[c + i]) for i in range(d - c)]
    return out


def words_of(path: Path, language: str) -> list[tuple[float, float, str]]:
    if FAKE:
        return [(i * 0.4, i * 0.4 + 0.38, w) for i, w in enumerate("Voici des sous-titres français à vérifier".split())]
    from faster_whisper import WhisperModel

    model = light("whisper", lambda: WhisperModel(WHISPER_MODEL, device="cpu", compute_type="int8"))
    segments, _ = model.transcribe(str(path), language=language[:2], word_timestamps=True, vad_filter=True)
    words: list[tuple[float, float, str]] = []
    for w in (w for s in segments for w in (s.words or [])):
        if words and not w.word.startswith(" "):  # « l » + « 'éviter » is one word
            start, _, text = words[-1]
            words[-1] = (start, w.end, text + w.word)
        else:
            words.append((w.start, w.end, w.word.strip()))
    return words


COLORS = {"white": "FFFFFF", "black": "000000", "yellow": "00FFFF", "purple": "F755A8", "red": "0000FF", "green": "00FF00", "blue": "FF0000"}


def subtitle(video: Path, p: dict) -> tuple[Path, list]:
    words = correct(words_of(video, p.get("language", "en")), SPOKEN.get(video.name, ""))
    out = new_file("mp4")
    if not words:
        ffmpeg("-i", video, "-c", "copy", out)
        return out, []
    stream = next(s for s in probe(video)["streams"] if s["codec_type"] == "video")
    w, h = stream["width"], stream["height"]
    size = int(p.get("font_size", 100))
    margin = max(20, 40 - int(p.get("y_offset", 75)))
    hot = COLORS.get(p.get("highlight_color", "purple"), COLORS["purple"])
    clock = lambda s: f"{int(s // 3600)}:{int(s // 60 % 60):02}:{s % 60:05.2f}"  # noqa: E731
    clean = lambda s: re.sub(r"[{}\\]", "", s)  # noqa: E731
    lines = []
    per = max(1, int(p.get("words_per_subtitle", 3)))
    for g in range(0, len(words), per):
        group = words[g : g + per]
        for i, (start, end, _) in enumerate(group):
            until = group[i + 1][0] if i + 1 < len(group) else end
            text = " ".join(f"{{\\c&H{hot}&}}{clean(x)}{{\\c&HFFFFFF&}}" if j == i else clean(x) for j, (_, _, x) in enumerate(group))
            lines.append(f"Dialogue: 0,{clock(start)},{clock(max(until, start + 0.05))},S,,0,0,0,,{text}")
    ass = new_file("ass")
    ass.write_text(
        f"[Script Info]\nScriptType: v4.00+\nPlayResX: {w}\nPlayResY: {h}\n\n[V4+ Styles]\n"
        "Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, Bold, Outline, Alignment, MarginL, MarginR, MarginV\n"
        f"Style: S,Montserrat,{size},&H00FFFFFF,&H00000000,-1,3,2,30,30,{margin}\n\n[Events]\n"
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n" + "\n".join(lines),
        encoding="utf-8",
    )
    ffmpeg("-i", video, "-vf", f"ass={ass}", "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", out)
    ass.unlink()
    return out, words


# ---------------------------------------------------------------- scripts

def write_script(topic: str, count: int) -> dict:
    """Asks a small model for `voice | picture` lines: far more reliable for it than nested JSON."""
    lines: list[tuple[str, str]] = []
    if not FAKE:
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer

        tok, model = heavy("text", lambda: (AutoTokenizer.from_pretrained(TEXT_MODEL), AutoModelForCausalLM.from_pretrained(TEXT_MODEL, torch_dtype=torch.float32)))
        ask = (
            f"Écris une vidéo courte en exactement {count} scènes sur ce sujet : {topic}\n"
            "Une ligne par scène, au format : phrase | image\n"
            "- phrase : ce que dit la voix, en français naturel, 12 mots maximum. La première phrase accroche, la dernière conclut.\n"
            "- image : what we see, in English, 15 words maximum, photographic.\n"
            "Exemple : Votre café est amer ? Voici pourquoi. | close-up of a steaming espresso cup on a wooden table, morning light\n"
            f"Réponds uniquement avec les {count} lignes."
        )
        text = tok.apply_chat_template([{"role": "user", "content": ask}], tokenize=False, add_generation_prompt=True, enable_thinking=False)
        ids = tok(text, return_tensors="pt")
        done = model.generate(**ids, max_new_tokens=60 * count, do_sample=True, temperature=0.7, top_p=0.9)
        answer = tok.decode(done[0][ids["input_ids"].shape[1] :], skip_special_tokens=True)
        for line in answer.splitlines():
            if "|" in line:
                voice, image = (x.strip(" -*\"«»") for x in line.split("|", 1))
                voice = re.sub(r"^(scène\s*)?\d+\s*[.:)-]\s*", "", voice, flags=re.I)
                if voice and image:
                    lines.append((shorten(voice), image))
    # Too few usable lines: complete with a neutral outline, so the rest of the site stays testable.
    spare = ["Et si on regardait ça de plus près ?", "Voici ce qu’il faut savoir.", "Le détail qui change tout.", "Presque personne n’y pense.", "Essayez dès aujourd’hui.", "Abonnez-vous pour la suite !"]
    lines = lines[:count]
    while len(lines) < count:
        lines.append((spare[-1] if len(lines) == count - 1 else spare[len(lines)], f"{topic}, cinematic photo"))
    return {
        "style": "cinematic photography, natural light, shallow depth of field",
        "music": "calm modern instrumental, soft beat",
        "scenes": [{"voice": v, "image": i, "motion": "slow camera push-in"} for v, i in lines],
    }


def shorten(text: str, limit: int = 80) -> str:
    """Cuts on a word, never in the middle of one."""
    if len(text) <= limit:
        return text
    return text[: limit - 1].rsplit(" ", 1)[0].rstrip(" ,;:") + "…"


# ---------------------------------------------------------------- endpoint -> engine

def handle(endpoint: str, p: dict, find, url) -> dict:
    """`find(url)` gives the local file behind a media URL; `url(path)` the reverse."""

    def file(path: Path, mime: str) -> dict:
        return {"url": url(path), "content_type": mime, "file_name": path.name, "file_size": path.stat().st_size}

    e = endpoint
    if e == "openrouter/router":
        m = re.match(r"Number of scenes: (\d+)\nTopic: (.*)", p.get("prompt", ""), re.S)
        return {"output": json.dumps(write_script(m[2].strip(), int(m[1])) if m else {}, ensure_ascii=False)}

    if e == "fal-ai/ffmpeg-api/loudnorm":
        return {"audio": file(loudnorm(find(p["audio_url"]), float(p.get("integrated_loudness", -18))), "audio/wav")}
    if e == "fal-ai/ffmpeg-api/metadata":
        return {"media": {"duration": duration(find(p["media_url"])), "url": p["media_url"]}}
    if e == "fal-ai/ffmpeg-api/compose":
        return {"video_url": url(compose(p["tracks"], find)), "thumbnail_url": ""}
    if e == "fal-ai/workflow-utilities/auto-subtitle":
        out, words = subtitle(find(p["video_url"]), p)
        return {"video": file(out, "video/mp4"), "subtitle_count": len(words), "transcription": " ".join(w for *_, w in words)}

    if "text-to-speech" in e or "/tts/" in e:
        return {"audio": file(speak(p["text"], p.get("voice", "french")), "audio/wav")}
    if "ace-step" in e or "lyria" in e:
        return {"audio": file(music(p["prompt"], float(p.get("duration", 30))), "audio/wav")}
    if "sound-effects" in e:
        return {"audio": file(sound_effect(p["text"], float(p.get("duration_seconds", 5))), "audio/wav")}

    if "reframe" in e:
        w, h = RATIOS.get(p.get("aspect_ratio", "9:16"), (576, 1024))
        out = new_file("mp4")
        ffmpeg("-i", find(p["video_url"]), "-filter_complex", f"[0:v]split[a][b];[a]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},boxblur=20[bg];[b]scale={w}:{h}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2", "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", out)
        return {"video": file(out, "video/mp4")}
    if "-to-video" in e:
        seconds = float(p.get("duration", 5))
        if p.get("image_url"):
            from PIL import Image

            image = find(p["image_url"])
            iw, ih = Image.open(image).size
            ratio = p.get("aspect_ratio", "auto")
            rw, rh = RATIOS.get(ratio, (iw, ih))
        else:
            rw, rh = RATIOS.get(p.get("aspect_ratio", "16:9"), (1024, 576))
            image = save_image(text_to_image(p["prompt"], rw, rh))
        k = 720 / min(rw, rh)
        return {"video": file(animate(image, p.get("prompt", ""), seconds, round(rw * k / 2) * 2, round(rh * k / 2) * 2), "video/mp4")}

    if "birefnet" in e:
        from rembg import remove
        from PIL import Image

        return {"image": file(save_image(remove(Image.open(find(p["image_url"])))), "image/png")}
    if "upscal" in e:
        from PIL import Image

        img = Image.open(find(p["image_url"])).convert("RGB")
        k = float(p.get("upscale_factor", 2))
        return {"image": file(save_image(img.resize((round(img.width * k), round(img.height * k)), Image.LANCZOS), "jpg"), "image/jpeg")}
    if "iclight" in e:
        return {"images": [file(save_image(image_to_image(find(p["image_url"]), p["prompt"], 0.5)), "image/png")]}
    if e.endswith("/fill"):
        return {"images": [file(save_image(image_to_image(find(p["image_url"]), p["prompt"], 1.0, find(p["mask_url"]))), "image/png")]}
    if p.get("image_urls"):
        source = find(p["image_urls"][0])
        return {"images": [file(save_image(image_to_image(source, p["prompt"], 0.7)), "image/png") for _ in range(int(p.get("num_images", 1)))]}
    if p.get("prompt"):
        w, h = target_size(p)
        return {"images": [file(save_image(text_to_image(p["prompt"], w, h)), "image/png") for _ in range(int(p.get("num_images", 1)))]}
    raise EngineError(f"modèle non disponible en mode local : {e}")
