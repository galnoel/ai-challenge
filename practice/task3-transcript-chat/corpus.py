"""Download the selected NAS transcripts and preserve PDF page boundaries."""
import hashlib
import json
import os
import re
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
SOURCES = json.loads((ROOT / "sources.json").read_text(encoding="utf-8"))


def fetch_pdfs(directory):
    directory.mkdir(parents=True, exist_ok=True)
    for source in SOURCES:
        target = directory / (source["id"] + ".pdf")
        if target.exists() and target.read_bytes().startswith(b"%PDF-"):
            continue
        request = urllib.request.Request(source["url"], headers={"User-Agent": "TranscriptPractice/1.0"})
        with urllib.request.urlopen(request, timeout=45) as response:
            data = response.read()
        if not data.startswith(b"%PDF-"):
            raise ValueError(f"Expected a PDF for {source['title']}. Check {source['url']}")
        with tempfile.NamedTemporaryFile(dir=directory, delete=False) as tmp:
            tmp.write(data)
        os.replace(tmp.name, target)


def chunks(text, size=180, overlap=35):
    words = text.split()
    for start in range(0, len(words), size - overlap):
        yield " ".join(words[start:start + size])
        if start + size >= len(words):
            break


def passage(source, page, position, text):
    return {k: source[k] for k in ("title", "date", "url")} | {
        "id": f"{source['id']}-p{page}-{position}", "page": page, "text": text}


def demo_notes():
    return [passage(s, s["demo_page"], 1, s["demo_note"]) for s in SOURCES]


def read_pdfs(directory):
    from pypdf import PdfReader

    records = []
    for source in SOURCES:
        file = directory / (source["id"] + ".pdf")
        before = len(records)
        for page, pdf_page in enumerate(PdfReader(file).pages, 1):
            text = pdf_page.extract_text() or ""
            text = re.sub(r"(?im)^\s*(?:National Archives of Singapore|lky[\\/].*?\.doc|\d+)\s*$", "", text)
            for position, chunk in enumerate(chunks(text), 1):
                records.append(passage(source, page, position, chunk))
        if len(records) == before:
            raise ValueError(f"No extractable text in {file.name}. Supply a text-searchable PDF.")
    return records


def content_hash(records, model):
    raw = json.dumps([model, records], ensure_ascii=False, sort_keys=True).encode()
    return hashlib.sha256(raw).hexdigest()
