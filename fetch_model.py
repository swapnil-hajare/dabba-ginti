"""Fetch the public, pinned model used by the keyless local recognizer."""
import hashlib
from pathlib import Path
from urllib.request import urlopen

name = "ggml-base-q5_1.bin"
expected = "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898"
destination = Path("models") / name
destination.parent.mkdir(exist_ok=True)
with urlopen("https://huggingface.co/ggerganov/whisper.cpp/resolve/main/" + name, timeout=180) as response:
    data = response.read()
if hashlib.sha256(data).hexdigest() != expected:
    raise RuntimeError("Unexpected speech model digest")
destination.write_bytes(data)
