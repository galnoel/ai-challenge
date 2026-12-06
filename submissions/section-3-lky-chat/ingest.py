"""Build a local passage index with verifiable source locations."""
import argparse
import hashlib
import json
import os
import re
import tempfile
from html.parser import HTMLParser
from io import BytesIO
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
SOURCES = json.loads((ROOT / "sources.json").read_text(encoding="utf-8"))
INDEX = DATA / "index.json"


def atomic_write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        temp.write(content)
    try:
        os.replace(temp.name, path)
    finally:
        Path(temp.name).unlink(missing_ok=True)


class PageText(HTMLParser):
    """Keep visible text and paragraph boundaries, including older pages using br."""

    def __init__(self):
        super().__init__()
        self.parts = []
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "noscript"}:
            self.hidden += 1
        if tag in {"p", "br", "h2", "div", "blockquote", "li"}:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in {"script", "style", "noscript"}:
            self.hidden = max(0, self.hidden - 1)
        if tag in {"p", "h2", "div", "blockquote", "li"}:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def chunks(text, size=115, overlap=28):
    words = text.split()
    for start in range(0, len(words), size - overlap):
        yield " ".join(words[start:start + size])
        if start + size >= len(words):
            break


def web_paragraphs(source, raw):
    parser = PageText()
    parser.feed(raw.decode("utf-8-sig"))
    visible = "\n".join(" ".join(line.split()) for line in "".join(parser.parts).splitlines() if line.strip())
    start = re.search(re.escape(source["start"]), visible, re.I)
    marker = source.get("before") or source["through"]
    end = re.compile(re.escape(marker), re.I).search(visible, start.end()) if start else None
    if not start or not end:
        raise ValueError("The source boundaries changed. Check the text against sources.json.")
    stop = end.end() if "through" in source else end.start()
    return visible[start.start():stop].strip().splitlines()


def extract(source, raw):
    if source["url"].endswith(".pdf"):
        from pypdf import PdfReader
        for page, pdf_page in enumerate(PdfReader(BytesIO(raw)).pages, 1):
            text = re.sub(r"(?im)^\s*(?:lky[\\/][^\n]*\.doc|\d+)\s*$", "", pdf_page.extract_text() or "")
            # On short transcript pages a single paragraph can reverse or qualify the preceding one.
            for part, chunk in enumerate(chunks(text, size=400, overlap=60), 1):
                yield record(source, f"p{page}-{part}", f"PDF p. {page}", f"#page={page}", chunk)
    else:
        for paragraph, text in enumerate(web_paragraphs(source, raw), 1):
            for part, chunk in enumerate(chunks(text, size=300, overlap=50), 1):
                fragment = "#:~:text=" + quote(" ".join(chunk.split()[:7]), safe="")
                yield record(source, f"s{paragraph}-{part}", source["locator"], fragment, chunk)


def record(source, suffix, locator, fragment, text):
    return {"id": f"{source['id']}-{suffix}", "title": source["title"], "kind": source["kind"],
            "date": source["date"], "locator": locator, "url": source["url"] + fragment, "text": text}


def build(refresh=False):
    passages, hashes = [], {}
    for source in SOURCES:
        extension = ".pdf" if source["url"].endswith(".pdf") else ".html"
        cache = DATA / "sources" / (source["id"] + extension)
        try:
            download = refresh or not cache.exists()
            if download:
                request = Request(source["url"], headers={"User-Agent": "LKY-Archive-Reader/1.0"})
                with urlopen(request, timeout=45) as response:
                    raw = response.read()
            else:
                raw = cache.read_bytes()
            found = list(extract(source, raw))
            if not found:
                raise ValueError("No extractable passages.")
            if download:
                atomic_write(cache, raw)
        except (OSError, ValueError) as exc:
            raise RuntimeError(f"{source['id']}: {exc}\nSource: {source['url']}\nLocal copy: {cache}") from exc
        passages.extend(found)
        hashes[source["id"]] = hashlib.sha256(raw).hexdigest()
        print(f"{source['id']}: {len(found)} passages", flush=True)
    # A reader can keep using the last complete corpus if a source changes or fails.
    atomic_write(INDEX, json.dumps({"source_sha256": hashes, "passages": passages}, ensure_ascii=False).encode())
    print(f"Indexed {len(passages)} passages.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", help="Fetch new copies of all sources")
    try:
        build(parser.parse_args().refresh)
    except (ImportError, RuntimeError, OSError) as error:
        raise SystemExit(str(error))
