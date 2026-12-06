"""BM25 search over every passage in the local archive."""
import json
import math
import re
from collections import Counter

from ingest import INDEX

STOP = set(("a an the to of for on in and or as at be is was were are by i you he we "
            "it they me my your our his have had has do does did can could would "
            "why how what which who that this those these there from with when lee kuan yew").split())


def tokens(text):
    words = re.findall(r"[a-z0-9]+", text.lower().replace("u.s.", "us"))
    return [w[:-1] if len(w) > 4 and w.endswith("s") and not w.endswith("ss") else w
            for w in words if w not in STOP and len(w) > 1]


class Archive:
    def __init__(self, passages):
        self.passages = passages
        self.counts = []
        frequency = Counter()
        for row in passages:
            words = tokens(" ".join(row[k] for k in ("title", "date", "kind", "locator", "text")))
            counts = Counter(words)
            self.counts.append(counts)
            frequency.update(counts.keys())
        self.lengths = [sum(counts.values()) for counts in self.counts]
        self.average = sum(self.lengths) / len(passages)
        self.idf = {word: math.log1p((len(passages) - n + 0.5) / (n + 0.5))
                    for word, n in frequency.items()}

    @classmethod
    def load(cls):
        if not INDEX.exists():
            raise RuntimeError("Build the archive first with python ingest.py.")
        return cls(json.loads(INDEX.read_text(encoding="utf-8"))["passages"])

    def search(self, question, previous=None, limit=4):
        weights = dict.fromkeys(tokens(question), 1.0)
        if previous:
            for term in tokens(previous["question"]):
                weights.setdefault(term, 0.4)
        ranked = []
        for row, counts, length in zip(self.passages, self.counts, self.lengths):
            scale = 1.2 * (0.25 + 0.75 * length / self.average)
            score = sum(weight * self.idf[word] * counts[word] * 2.2 / (counts[word] + scale)
                        for word, weight in weights.items() if word in counts)
            if previous and row["id"] in previous["passage_ids"]:
                score += 2.0
            if score:
                ranked.append((score, row))
        ranked.sort(key=lambda pair: pair[0], reverse=True)
        return [row for _, row in ranked[:limit]]
