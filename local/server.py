"""Local stand-in for fal.ai, plus a reverse proxy to the site so that one port is enough.

  /q/<endpoint>            fal queue protocol: submit, status, result
  /storage/upload/initiate file uploads
  /media/<file>            generated files
  anything else            the site (Node server on SITE_PORT)

/q and /storage require the FAL_KEY shared with the site: only the site can start work.
"""
import http.client
import json
import mimetypes
import os
import queue
import re
import shutil
import threading
import time
import traceback
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import engines

PORT = int(os.environ.get("PORT", 8000))
SITE_PORT = int(os.environ.get("SITE_PORT", 3000))
KEY = os.environ["FAL_KEY"]
PUBLIC_URL = os.environ.get("PUBLIC_URL", f"http://localhost:{PORT}").rstrip("/")
SELF = f"http://127.0.0.1:{PORT}"
MAX_BODY = 20 * 1024 * 1024
NAME = re.compile(r"[0-9a-f]{32}\.[a-z0-9]{2,5}")

jobs: dict[str, dict] = {}
todo: "queue.Queue[str]" = queue.Queue()
uploads: dict[str, Path] = {}


def media_url(path: Path) -> str:
    return f"{PUBLIC_URL}/media/{path.name}"


def media_file(url: str) -> Path:
    """Only files made or received by this server: never fetches anything."""
    name = str(url).rsplit("/", 1)[-1].split("?")[0]
    path = engines.MEDIA / name
    if not NAME.fullmatch(name) or not path.is_file():
        raise engines.EngineError("en mode local, importez le fichier depuis votre appareil")
    return path


def worker() -> None:
    while True:
        job = jobs[todo.get()]
        job["status"] = "IN_PROGRESS"
        started = time.time()
        try:
            job["result"] = engines.handle(job["endpoint"], job["input"], media_file, media_url)
            print(f"[local] {job['endpoint']} en {time.time() - started:.1f} s", flush=True)
        except Exception as err:  # noqa: BLE001 - reported to the site as a model error
            job["error"] = str(err) or type(err).__name__
            traceback.print_exc()
        job["status"] = "COMPLETED"


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def reply(self, code: int, body) -> None:
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def body(self) -> bytes:
        size = int(self.headers.get("Content-Length") or 0)
        if size > MAX_BODY:
            self.close_connection = True
            raise ValueError("body too large")
        return self.rfile.read(size)

    def route(self) -> None:
        path = self.path.split("?")[0]
        if path.startswith("/media/"):
            return self.media(path[7:])
        if path.startswith("/upload/") and self.command == "PUT":
            target = uploads.pop(path[8:], None)
            data = self.body()
            if target is None:
                return self.reply(404, {"detail": "unknown upload"})
            target.write_bytes(data)
            return self.reply(200, {})
        if path.startswith(("/q/", "/storage/")):
            if self.headers.get("Authorization") != f"Key {KEY}":
                self.close_connection = True
                return self.reply(401, {"detail": "unauthorized"})
            return self.fal(path)
        return self.site()

    do_GET = do_POST = do_PUT = do_HEAD = do_DELETE = do_OPTIONS = route

    # ---- fal

    def fal(self, path: str) -> None:
        if path == "/storage/upload/initiate":
            name = json.loads(self.body()).get("file_name", "")
            ext = re.sub(r"[^a-z0-9]", "", name.rsplit(".", 1)[-1].lower())[:5]
            target, token = engines.new_file(ext if len(ext) > 1 else "bin"), uuid.uuid4().hex
            uploads[token] = target
            return self.reply(200, {"upload_url": f"{SELF}/upload/{token}", "file_url": media_url(target)})
        found = re.fullmatch(r"/q/requests/([0-9a-f]{32})(/status)?", path)
        if found:
            job = jobs.get(found[1])
            if not job:
                return self.reply(404, {"detail": "requête inconnue (le serveur local a redémarré)"})
            if found[2]:
                return self.reply(200, {"status": job["status"], "request_id": found[1]})
            if "error" in job:
                return self.reply(500, {"detail": job["error"]})
            return self.reply(200, job.get("result") or {})
        if self.command != "POST":
            return self.reply(404, {"detail": "not found"})
        job_id = uuid.uuid4().hex
        jobs[job_id] = {"endpoint": path[3:], "input": json.loads(self.body()), "status": "IN_QUEUE"}
        todo.put(job_id)
        base = f"{SELF}/q/requests/{job_id}"
        return self.reply(200, {"request_id": job_id, "status_url": f"{base}/status", "response_url": base, "queue_position": todo.qsize()})

    # ---- files, with ranges so that videos can seek

    def media(self, name: str) -> None:
        path = engines.MEDIA / name
        if not NAME.fullmatch(name) or not path.is_file():
            return self.reply(404, {"detail": "not found"})
        size = path.stat().st_size
        start, end, code = 0, size - 1, 200
        asked = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers.get("Range") or "")
        if asked and int(asked[1]) < size:
            start, end, code = int(asked[1]), min(int(asked[2] or end), end), 206
        self.send_response(code)
        self.send_header("Content-Type", mimetypes.guess_type(name)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Accept-Ranges", "bytes")
        if code == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        if self.command == "HEAD":
            return
        with path.open("rb") as f:
            f.seek(start)
            left = end - start + 1
            while left > 0 and (chunk := f.read(min(65536, left))):
                self.wfile.write(chunk)
                left -= len(chunk)

    # ---- the site

    def site(self) -> None:
        upstream = http.client.HTTPConnection("127.0.0.1", SITE_PORT, timeout=300)
        try:
            headers = {k: v for k, v in self.headers.items() if k.lower() not in ("connection", "transfer-encoding", "content-length")}
            upstream.request(self.command, self.path, body=self.body() or None, headers=headers)
            res = upstream.getresponse()
        except OSError:
            return self.reply(502, {"detail": "le site démarre, réessayez dans quelques secondes"})
        self.send_response(res.status)
        length = res.getheader("Content-Length")
        for k, v in res.getheaders():
            if k.lower() not in ("connection", "transfer-encoding", "date", "server"):
                self.send_header(k, v)
        if length is None:
            self.send_header("Connection", "close")
            self.close_connection = True
        self.end_headers()
        shutil.copyfileobj(res, self.wfile)
        upstream.close()


if __name__ == "__main__":
    threading.Thread(target=worker, daemon=True).start()
    print(f"[local] {PUBLIC_URL}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
