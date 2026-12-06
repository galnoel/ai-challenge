"""Small REST client. The key is sent in a header and stays out of URLs."""
import json
import math
import os
import re
import time
import urllib.error
import urllib.request

CHAT_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
EMBED_MODEL = os.environ.get("GEMINI_EMBED_MODEL", "gemini-embedding-001")


def call(model, method, body):
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        raise RuntimeError("Set GEMINI_API_KEY for live mode, or run app.py demo.")
    if not re.fullmatch(r"[A-Za-z0-9._-]+", model):
        raise ValueError("Use a bare Gemini model ID, e.g. gemini-embedding-001.")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:{method}"
    request = urllib.request.Request(url, json.dumps(body).encode(), headers={
        "Content-Type": "application/json", "x-goog-api-key": key})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=75) as response:
                return json.load(response)
        except urllib.error.HTTPError as exc:
            if exc.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise RuntimeError(f"Gemini {method} failed (HTTP {exc.code}). Check model, quota and credentials.") from exc
            time.sleep(2 ** attempt)


def embeddings(texts, model, task):
    requests = [{"model": "models/" + model, "content": {"parts": [{"text": t}]},
                 "taskType": task, "outputDimensionality": 768} for t in texts]
    raw = call(model, "batchEmbedContents", {"requests": requests})
    vectors = [e["values"] for e in raw["embeddings"]]
    if len(vectors) != len(texts) or any(len(v) != 768 or not all(map(math.isfinite, v)) for v in vectors):
        raise ValueError("Gemini returned incomplete embeddings.")
    return vectors


def generate(system, payload, schema):
    raw = call(CHAT_MODEL, "generateContent", {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": json.dumps(payload, ensure_ascii=False)}]}],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json", "responseSchema": schema}})
    candidates = raw.get("candidates", [])
    if not candidates or candidates[0].get("finishReason") != "STOP":
        return {}
    parts = candidates[0].get("content", {}).get("parts", [])
    try:
        return json.loads("".join(p.get("text", "") for p in parts if not p.get("thought")))
    except ValueError:
        return {}
