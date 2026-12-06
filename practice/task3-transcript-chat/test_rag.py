"""Offline integration tests. Use real PDF parsing and Chroma with local test vectors."""
import tempfile
import unittest
from pathlib import Path

from app import REFUSAL, answer, demo_answer, format_answer
from corpus import SOURCES, chunks, demo_notes, read_pdfs
from retrieval import ArchiveIndex, build_index


def test_vectors(texts, model, task):
    # Distinct directions for the two fixture topics. No network or model download.
    return [[1 + t.lower().count("housing"), 1 + t.lower().count("lawyer"), 1] for t in texts]


class ArchiveTests(unittest.TestCase):
    def test_chunks_keep_tail_and_overlap(self):
        result = list(chunks("one two three four five six seven", 4, 1))
        self.assertEqual(result, ["one two three four","four five six seven"])

    def test_demo_source_and_unsupported_year(self):
        self.assertIn("#page=2",demo_answer("What housing target did Lee describe at Tiong Bahru?"))
        self.assertEqual(demo_answer("What housing target did Lee give at Tiong Bahru in 2024?"), REFUSAL)

    def test_invalid_citation_or_evidence(self):
        passage = demo_notes()[0]
        for key, evidence in [("made-up","housing"), (passage["id"],"invented evidence")]:
            result = {"statements":[{"sentence":"A claim.","passage_id":key,"evidence":evidence}]}
            self.assertEqual(format_answer(result,[passage]), REFUSAL)

    def test_pdf_to_cited_answer_and_atomic_rebuild(self):
        from pypdf import PdfWriter
        from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            path = Path(tmp)
            for i,s in enumerate(SOURCES):
                writer = PdfWriter()
                for text in ["Opening remarks.", "Housing plans included parks." if i == 2 else "The lawyer spoke."]:
                    page = writer.add_blank_page(width=400, height=400)
                    font = DictionaryObject({NameObject("/Type"):NameObject("/Font"),
                        NameObject("/Subtype"):NameObject("/Type1"),NameObject("/BaseFont"):NameObject("/Helvetica")})
                    page[NameObject("/Resources")] = DictionaryObject({NameObject("/Font"):DictionaryObject({NameObject("/F1"):font})})
                    stream = DecodedStreamObject()
                    stream.set_data(f"BT /F1 12 Tf 20 200 Td ({text}) Tj ET".encode())
                    page[NameObject("/Contents")] = writer._add_object(stream)
                writer.write(path / (s["id"] + ".pdf"))
            records = read_pdfs(path)
            self.assertEqual(len(records), 8)
            state = build_index(records,path,test_vectors,"fixture")
            self.assertEqual(build_index(records,path,test_vectors,"fixture"),state)
            def fail(*args):
                raise RuntimeError("simulated quota failure")
            with self.assertRaisesRegex(RuntimeError, "quota"):
                build_index(records,path,fail,"other-embedding")
            index = ArchiveIndex(path,test_vectors)
            hits = index.search("Tiong Bahru housing parks")
            self.assertEqual(hits[0]["id"], "tiong-bahru-1969-p2-1")
            def generator(system,payload,schema):
                if "query" in schema["properties"]:
                    return {"query":"Tiong Bahru housing parks"}
                if "supported" in schema["properties"]:
                    return {"supported":True}
                top = payload["passages"][0]
                return {"statements":[{"sentence":"We planned parks.","passage_id":top["id"],"evidence":top["text"]}]}
            history = [{"role":"user","content":"Tell me about Tiong Bahru housing."}]
            reply = answer("Which amenities?",index,history,generator)
            self.assertIn("We planned parks. [1]",reply)
            self.assertIn("lky19691025.pdf#page=2",reply)
            def reject(system,payload,schema):
                if "supported" in schema["properties"]:
                    return {"supported":False}
                return generator(system,payload,schema)
            self.assertEqual(answer("What did Lee say about housing in 2024?",index,history,reject),REFUSAL)


if __name__ == "__main__":
    unittest.main()
