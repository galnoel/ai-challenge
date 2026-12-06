"""Persistent dense retrieval plus a lexical rerank of the nearest passages."""
import json
import math
import os
import re
import tempfile
import uuid
from collections import Counter
from pathlib import Path

from corpus import content_hash
from gemini import EMBED_MODEL, embeddings

STOP = set("a an the of at to for in on as and or be is are was were would could should had have did do does how what which who when where why he his she i you it that this about tell me say lee kuan yew speech said".split())


def tokens(text):
    return [t for t in re.findall(r"[\w]+", text.lower()) if t not in STOP]


def lexical(question, records):
    """BM25 over the supplied candidates. Retain zero scores for rank fusion."""
    words = set(tokens(question))
    docs = [Counter(tokens(r["title"] + " " + r["text"])) for r in records]
    sizes = [sum(d.values()) for d in docs]
    avg = sum(sizes) / max(1, len(sizes)) or 1
    df = {w: sum(w in doc for doc in docs) for w in words}
    scores = {}
    for record, doc, size in zip(records, docs, sizes):
        score = 0
        for w in words:
            idf = math.log(1 + (len(docs) - df[w] + 0.5) / (df[w] + 0.5))
            score += idf * doc[w] * 2.2 / (doc[w] + 1.2 * (0.25 + 0.75 * size / avg))
        scores[record["id"]] = score
    return scores


def client_for(path):
    import chromadb
    from chromadb.config import Settings
    return chromadb.PersistentClient(path=str(path / "chroma"), settings=Settings(anonymized_telemetry=False))


def build_index(records, path, embed=embeddings, model=EMBED_MODEL):
    if not records:
        raise ValueError("Cannot build an empty index.")
    path.mkdir(parents=True, exist_ok=True)
    manifest = path / "active.json"
    digest = content_hash(records, model)
    client = client_for(path)
    if manifest.exists():
        old = json.loads(manifest.read_text())
        if old["digest"] == digest and client.get_collection(old["name"], embedding_function=None).count() == len(records):
            return old
    name = "passages-" + uuid.uuid4().hex
    collection = client.create_collection(name, embedding_function=None,
                                          configuration={"hnsw": {"space": "cosine"}})
    # Publish the pointer only after all vectors exist. Readers retain a complete index.
    try:
        for start in range(0, len(records), 32):
            group = records[start:start + 32]
            texts = [r["title"] + "\n" + r["text"] for r in group]
            vectors = embed(texts, model, "RETRIEVAL_DOCUMENT")
            collection.add(ids=[r["id"] for r in group], documents=[r["text"] for r in group],
                           embeddings=vectors, metadatas=[{k:r[k] for k in ("title","date","url","page")} for r in group])
        state = {"digest":digest,"model":model,"name":name,"passages":len(records)}
        with tempfile.NamedTemporaryFile("w", dir=path, delete=False) as tmp:
            json.dump(state, tmp)
        os.replace(tmp.name, manifest)
    except Exception:
        client.delete_collection(name)
        raise
    return state


class ArchiveIndex:
    def __init__(self, path, embed=embeddings):
        manifest = Path(path) / "active.json"
        if not manifest.exists():
            raise RuntimeError("Run 'python app.py ingest' to build the archive index first.")
        state = json.loads(manifest.read_text())
        self.embed = embed
        self.model = state["model"]
        self.collection = client_for(path).get_collection(state["name"], embedding_function=None)

    def search(self, question):
        vector = self.embed([question], self.model, "RETRIEVAL_QUERY")
        found = self.collection.query(query_embeddings=vector, n_results=min(20,self.collection.count()),
                                      include=["documents","metadatas"])
        nearest = [dict(meta, id=key, text=text) for key,text,meta in
                   zip(found["ids"][0],found["documents"][0],found["metadatas"][0])]
        scores = lexical(question, nearest)
        lexical_order = sorted((k for k in scores if scores[k] > 0),key=scores.get,reverse=True)
        # Reciprocal rank fusion keeps semantic matches even with no shared words.
        rank = {r["id"]: 1 / (30 + i) for i,r in enumerate(nearest, 1)}
        for i,key in enumerate(lexical_order, 1):
            rank[key] += 1 / (30 + i)
        return sorted(nearest,key=lambda r:rank[r["id"]],reverse=True)[:6]
