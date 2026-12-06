"""Run the labelled questions through the same pipeline used in chat."""
import argparse
import json
from pathlib import Path

from app import REFERENCE, respond
from ingest import INDEX, ROOT, atomic_write
from model import LocalModel, MODEL, REVISION
from retrieval import Archive

CASES = json.loads((ROOT / "cases.json").read_text(encoding="utf-8"))


def gold_hit(ids, prefixes):
    return any(passage.startswith(tuple(prefixes)) for passage in ids)


def evaluate(archive, generate):
    rows, history = [], {}
    for case in CASES:
        question, gold = case["question"], case["gold"]
        previous = history.get(case.get("after"))
        result = {"id": case["id"], "split": case.get("split", "development"), "question": question}
        if generate is None:
            context = previous if REFERENCE.search(question) else None
            retrieved = [r["id"] for r in archive.search(question, context)]
            history[case["id"]] = {"question": question, "passage_ids": retrieved[:1]}
        else:
            reply = respond(question, archive, generate, previous)
            retrieved = reply.retrieved
            history[case["id"]] = reply.context()
            cited = history[case["id"]]["passage_ids"]
            body = reply.text.lower()
            matched = all(any(term in body for term in group) for group in case.get("concepts", []))
            matched = matched and not any(term in body for term in case.get("exclude", []))
            passed = (bool(cited) and gold_hit(cited, gold) and matched) if gold else not cited
            result.update(status=reply.status, cited=cited, passed=passed, output=reply.render())
        result.update(retrieved=retrieved, hit_at_4=gold_hit(retrieved, gold) if gold else None)
        rows.append(result)
        print(f"{case['id']:12} top four: {', '.join(retrieved)}  {result.get('status', '')}", flush=True)
    answerable = [r for r in rows if r["hit_at_4"] is not None]
    summary = {"retrieval_hits_at_4": sum(r["hit_at_4"] for r in answerable), "answerable": len(answerable)}
    if generate is not None:
        negatives = [r for r in rows if r["hit_at_4"] is None]
        summary.update(answer_checks_passed=sum(r["passed"] for r in answerable),
                       abstentions_correct=sum(r["passed"] for r in negatives), unsupported=len(negatives))
    return {"model": MODEL if generate else None, "model_revision": REVISION if generate else None,
            "source_sha256": json.loads(INDEX.read_text(encoding="utf-8"))["source_sha256"],
            "passages": len(archive.passages), "summary": summary, "cases": rows}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--retrieval-only", action="store_true")
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    try:
        report = evaluate(Archive.load(), None if args.retrieval_only else LocalModel())
        print(json.dumps(report["summary"], indent=2))
        if args.report:
            atomic_write(args.report, (json.dumps(report, indent=2, ensure_ascii=False) + "\n").encode())
    except (ImportError, RuntimeError, OSError) as error:
        raise SystemExit(str(error))
