import unittest
from unittest.mock import patch

from app import GREETING_REPLY, REFUSAL, load_archive, main, respond
from ingest import chunks, extract
from retrieval import Archive

SOURCE = {"id": "sample", "kind": "memoir excerpt", "date": "2009-05-26",
          "title": "A test excerpt", "url": "https://example.org/debate",
          "locator": "col. 307", "start": "Our families", "through": "their future."}
HTML = b"<p>The MP said:</p><p>Our <em>families</em> cared about their future.</p><p>The MP continued.</p>"


class Scripted:
    def __init__(self, responses):
        self.responses = iter(responses)
        self.payloads = []

    def __call__(self, system, payload, *args):
        self.payloads.append(payload)
        return next(self.responses)

    support_margin = __call__


class ArchiveTests(unittest.TestCase):
    def setUp(self):
        self.row, = extract(SOURCE, HTML)
        self.archive = Archive([self.row])

    def test_memoir_scope(self):
        self.assertEqual(self.row["text"], "Our families cared about their future.")
        self.assertTrue(self.row["url"].startswith(SOURCE["url"] + "#:~:text="))
        with self.assertRaisesRegex(ValueError, "boundaries changed"):
            list(extract(SOURCE, HTML.replace(b"their future", b"something else")))

    def test_overlap_and_tail(self):
        self.assertEqual(list(chunks("one two three four five six", 4, 2)),
                         ["one two three four", "three four five six"])

    def test_citation_is_from_selected_archive_record(self):
        model = Scripted([2, "We cared about our families' future.", 2])
        reply = respond("What mattered to your families?", self.archive, model)
        self.assertEqual(reply.source["id"], self.row["id"])
        self.assertIn(self.row["url"], reply.render())

    def test_abstains_for_bad_selection_or_rejected_claim(self):
        for script in ([0], [-2], [1, "INSUFFICIENT"], [1, "We flew to Mars.", -2]):
            with self.subTest(script=script):
                reply = respond("What did your families want?", self.archive, Scripted(script))
                self.assertEqual(reply.render(), REFUSAL)
                self.assertIsNone(reply.source)

    def test_year_and_empty_query(self):
        self.assertEqual(respond("What did your families do in 2024?", self.archive, Scripted([])).render(),
                         REFUSAL)
        with self.assertRaises(ValueError):
            respond("   ", self.archive, Scripted([]))

    def test_greeting_does_not_require_archive_evidence(self):
        reply = respond("hai", self.archive, Scripted([]))
        self.assertEqual(reply.status, "greeting")
        self.assertEqual(reply.render(), GREETING_REPLY)

    def test_previous_question_only_for_followup(self):
        previous = {"question": "What did your families want?", "passage_ids": [self.row["id"]]}
        followup = Scripted([0])
        respond("Why did that matter?", self.archive, followup, previous)
        self.assertIn("Earlier question:", followup.payloads[0])
        new_topic = Scripted([0])
        respond("What were your families like?", self.archive, new_topic, previous)
        self.assertNotIn("Earlier question:", new_topic.payloads[0])

    def test_load_archive_builds_index_when_missing(self):
        with patch("app.INDEX") as index, \
                patch("app.build") as build, \
                patch("app.Archive.load", return_value=self.archive) as load:
            index.exists.return_value = False
            self.assertIs(load_archive(), self.archive)
        build.assert_called_once_with()
        load.assert_called_once_with()

    def test_running_without_command_starts_browser(self):
        with patch("app.sys.argv", ["app.py"]), \
                patch("app.load_archive", return_value=self.archive), \
                patch("app.LocalModel"), \
                patch("app.browser") as browser:
            main()
        browser.assert_called_once()


if __name__ == "__main__":
    unittest.main()
