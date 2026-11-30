"""Serve the packing list and transcribe short, in-memory WAV microphone turns."""
import io
import json
import os
from pathlib import Path
import threading
import wave
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent
MODEL_PATH = Path(os.environ.get("WHISPER_MODEL", ROOT / "models" / "ggml-base-q5_1.bin"))
MAX_BYTES = 16_000 * 2 * 16 + 1000
GLOSSARY = "Packing list for a Pune tiffin kitchen. Customers Neha and Amit. Buildings Gulmohar and Surabhi. Routes Kothrud and Karve Nagar."
model_lock = threading.Lock()
model = None
try:
    import numpy as np
    from pywhispercpp.model import Model
except ImportError:
    Model = None


def recognize(data, language):
    global model
    with wave.open(io.BytesIO(data), "rb") as recording:
        if (recording.getnchannels(), recording.getsampwidth(), recording.getframerate()) != (1, 2, 16000):
            raise ValueError("Expecting a mono, 16 kHz, signed PCM WAV.")
        frames = recording.readframes(min(recording.getnframes(), 16 * 16000))
    pcm = np.frombuffer(frames, dtype="<i2").astype(np.float32) / 32768
    if len(pcm) < 1600 or np.max(np.abs(pcm)) < 0.008:
        return ""
    with model_lock:
        if model is None:
            model = Model(str(MODEL_PATH), n_threads=min(4, os.cpu_count() or 2),
                          print_progress=False, print_realtime=False, print_timestamps=False)
        segments = model.transcribe(pcm, language=language, initial_prompt=GLOSSARY, no_context=True)
        return " ".join(s.text.strip() for s in segments if s.text.strip())


class KitchenHandler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".mjs": "application/javascript"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "dist"), **kwargs)

    def json_response(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if urlsplit(self.path).path == "/api/health":
            return self.json_response(200, {"localSpeech": bool(Model and MODEL_PATH.is_file())})
        super().do_GET()

    def do_POST(self):
        url = urlsplit(self.path)
        if url.path != "/api/transcribe":
            return self.json_response(404, {"error": "Unknown endpoint"})
        if not Model or not MODEL_PATH.is_file():
            return self.json_response(503, {"error": "Local speech model is unavailable"})
        language = parse_qs(url.query).get("lang", ["en"])[0]
        if language not in {"en", "hi", "mr"}:
            return self.json_response(400, {"error": "Unsupported voice language"})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size <= 44 or size > MAX_BYTES:
                return self.json_response(413, {"error": "Provide one short voice turn"})
            audio = self.rfile.read(size)
            transcript = recognize(audio, language)
        except (ValueError, EOFError, wave.Error):
            return self.json_response(400, {"error": "Invalid PCM audio"})
        except Exception:
            return self.json_response(503, {"error": "Could not process this voice turn"})
        self.json_response(200, {"text": transcript})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    address = os.environ.get("BIND_HOST", "127.0.0.1")
    print(f"Dabba Ginti running at http://{address}:{port}", flush=True)
    ThreadingHTTPServer((address, port), KitchenHandler).serve_forever()
