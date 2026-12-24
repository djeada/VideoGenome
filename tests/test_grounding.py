"""What a brief says, read by code: subjects, countable numbers, unfinished lines."""
from __future__ import annotations

import unittest

from videogenome.grounding import clip, countable, cut_word, english, foreign_words, shares_subject, stated, stops_short, subject_words


class GroundingTests(unittest.TestCase):
    def test_wishes_about_the_video_are_not_a_subject(self) -> None:
        self.assertEqual(subject_words("Make an amazing viral video, very cinematic, for everybody!"), set())
        self.assertTrue(subject_words("Explain photosynthesis"))
        self.assertTrue(subject_words("Promo for our new EV"))

    def test_words_match_in_any_common_form(self) -> None:
        self.assertTrue(shares_subject("Borrowing made simple", "Members borrow seeds"))
        self.assertFalse(shares_subject("Futuristic travel", "Members borrow seeds"))
        self.assertEqual(foreign_words("Seeds for the Nextgen", "Members borrow a seed"), ["Nextgen"])
        self.assertEqual(foreign_words("Borrowing libraries run and make, running, making Seedify",
                                       "Make a library, run it, borrow a seed"), ["Seedify"])

    def test_countable_numbers_come_with_the_words_that_follow_them(self) -> None:
        cases = {
            "In 2009 four neighbours sang in a stairwell because the hall was locked.": [
                (2009, "", "four neighbours sang in a stairwell"), (4, "", "neighbours sang in a stairwell")],
            "98% of parcels arrive on time, and 4.2 million people order.": [
                (98, "%", "of parcels arrive on time"), (4.2, "million", "people order")],
            "Lend 12,400 books and 3 maps.": [(12400, "", "books"), (3, "", "maps")],
            "A lesson for 12-year-olds. Open 22:00 to 6:00, or 9 am. On the 3rd floor. Built in 1990.": [],
        }
        for brief, expected in cases.items():
            with self.subTest(brief=brief):
                self.assertEqual([(n["value"], n["unit"], n["label"]) for n in countable(brief)], expected)

    def test_a_line_cut_at_its_limit_is_noticed(self) -> None:
        for line, limit in (("A short lesson on why we", 24), ("Staff training for an", None), ("Borrow and", None)):
            self.assertTrue(stops_short(line, limit), line)
        for line in ("What are you waiting for", "Come on in", "Two bulges, two tides", "Sleep on it. Then the", "Go"):
            self.assertEqual(stops_short(line, 40), line.endswith("the"), line)

    def test_a_word_missing_its_end_is_noticed(self) -> None:
        brief = "Northbay Council tests the seeds daily"
        self.assertEqual(cut_word("Thanks to Northbay Counci", brief), "Council")
        for line in ("Northbay Council", "One seed", "Tested daily", "Ask your counsellor", "No"):
            self.assertIsNone(cut_word(line, brief), line)

    def test_words_given_after_a_label_are_taken_as_written(self) -> None:
        brief = "A free library. Button: \"Borrow a packet\". Source: Harbour School, year 6.\nCredit: none"
        self.assertEqual(stated(brief, "button", "cta"), "Borrow a packet")
        self.assertEqual(stated(brief, "source"), "Harbour School, year 6")
        self.assertIsNone(stated(brief, "source", limit=10))
        self.assertIsNone(stated("Press the button to start: it is free.", "button"))

    def test_other_languages_are_left_alone(self) -> None:
        self.assertTrue(english("Members borrow seeds in spring and return them in autumn."))
        for brief in ("Die Bibliothek verleiht Saatgut. Mitglieder geben im Herbst Samen zurück. Ruf uns an!",
                      "La bibliothèque prête des graines au printemps.", "种子图书馆春天借出种子。", ""):
            self.assertFalse(english(brief), brief)

    def test_clip_ends_on_a_word_that_carries_meaning(self) -> None:
        self.assertEqual(clip("Staff training for an office", 21), "Staff training")
        self.assertEqual(clip("Short", 21), "Short")


if __name__ == "__main__":
    unittest.main()
