"""Films composed for briefs that no template tells, and connecting any language model.

A scripted writer stands in for the model: these tests check what the system does
with good, bad and missing replies, not how well any model directs.
"""
from __future__ import annotations

import copy
import importlib.util
import json
import os
import tempfile
import unittest
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from unittest import mock

from tests.test_fill import ScriptedWriter
from tests.test_plugins import _Server
from videogenome import arcs, direct
from videogenome.bench import run_bench
from videogenome.blueprint import validate_blueprint
from videogenome.compiler import ProductionError
from videogenome.fill import Filler, check_values, slot_contracts
from videogenome.mcp_server import Server
from videogenome.plugins import PluginError
from videogenome.procedural import catalog
from videogenome.profile import Profile
from videogenome.service import Service, Workspace
from videogenome.writers import CommandWriter, OpenAIChatWriter, writer_from_environment

HAS_BROWSER = bool(importlib.util.find_spec("playwright"))
BRIEF = ("Promo for Millbrook Seed Library. Members borrow vegetable seeds in spring and return seeds in autumn. "
         "Last year 340 packets went out. It is free. Button: Borrow a packet.")
BOARD = {"title": "Borrow a garden", "arc": "own", "look": "paper-print", "energy": "calm-tech",
         "brand": "Millbrook Seed Library", "beats": [
             {"shot": "question", "role": "hook", "purpose": "Can you borrow a garden?"},
             {"shot": "journey", "role": "loop", "purpose": "Borrow, grow, return", "items": 3},
             {"shot": "number", "role": "scale", "purpose": "340 packets last year", "number": 340},
             {"shot": "signoff", "role": "close", "purpose": "The library's name and how to start"}]}
COPY = {"hook_line": "Can you borrow a garden?", "loop_1": "Borrow", "loop_1_detail": "Pick a packet in spring",
        "loop_2": "Grow", "loop_2_detail": "Plant it and let some go to seed", "loop_3": "Return",
        "loop_3_detail": "Bring seeds back in autumn", "scale_number": 340, "scale_label": "packets went out",
        "close_name": "Millbrook Seed Library", "close_button": "Borrow a packet"}


def writer(*replies: object) -> ScriptedWriter:
    ScriptedWriter.queue = [r if isinstance(r, str) else json.dumps(r) for r in replies]
    ScriptedWriter.seen = []
    return ScriptedWriter("scripted", {})


def changed(**values: object) -> dict:
    return {**copy.deepcopy(BOARD), **values}


class StoryboardTests(unittest.TestCase):
    def test_a_good_storyboard_is_used_as_written(self) -> None:
        board, record = direct.storyboard(BRIEF, writer({**BOARD, "missing": []}))
        self.assertEqual(board, BOARD)
        self.assertEqual((record["by"], len(record["attempts"])), ("writer", 1))
        asked = ScriptedWriter.seen[0][0]["content"]
        for expected in (BRIEF, "problem-agitate-solve", "340 (packets went out)"):
            self.assertIn(expected, asked)

    def test_problems_go_back_to_the_writer(self) -> None:
        bad = changed(beats=[BOARD["beats"][-1], *BOARD["beats"][:-1]])
        board, record = direct.storyboard(BRIEF, writer({**bad, "missing": []}, {**BOARD, "missing": []}))
        self.assertEqual(board["beats"][-1]["shot"], "signoff")
        self.assertIn("only signoff", ScriptedWriter.seen[1][-1]["content"])
        self.assertEqual(len(record["attempts"]), 2)

    def test_a_weak_writer_still_gets_a_sound_story_and_the_record_says_so(self) -> None:
        board, record = direct.storyboard(BRIEF, writer("no idea", '{"arc": "how-it-works", "look": "flat-pop"}', "still no",),
                                          max_attempts=3)
        self.assertEqual(record["by"], "arc hook-payoff")
        self.assertIn("No storyboard from the writer passed", record["note"])
        self.assertEqual(direct.storyboard_issues(board, BRIEF), [])
        board, record = direct.storyboard(BRIEF, writer('{"arc": "how-it-works", "look": "flat-pop"}'), max_attempts=1)
        self.assertEqual((record["by"], board["look"]), ("arc how-it-works", "flat-pop"))

    def test_a_thin_brief_is_refused_only_after_asking_twice(self) -> None:
        thin = {**BOARD, "brand": None, "missing": ["what the product does"]}
        with self.assertRaisesRegex(direct.BriefTooThin, "what the product does"):
            direct.storyboard("Make something premium for my startup.", writer(thin, thin))
        board, _ = direct.storyboard(BRIEF, writer({**BOARD, "missing": ["a slogan"]}, {**BOARD, "missing": []}))
        self.assertEqual(board, BOARD)

    def test_a_brief_without_a_subject_never_reaches_the_writer(self) -> None:
        for brief in ("Make me an amazing viral video, very cinematic, everybody should love it.",
                      "We are launching something next month. Tease it. I will tell you what it is later."):
            with self.subTest(brief=brief), self.assertRaisesRegex(direct.BriefTooThin, "not what the video is about"):
                direct.storyboard(brief, writer({**BOARD, "missing": []}))
            self.assertEqual(ScriptedWriter.seen, [])

    def test_a_writer_cannot_refuse_a_brief_that_says_enough(self) -> None:
        shy = {**BOARD, "missing": ["a call to action"]}
        board, record = direct.storyboard(BRIEF, writer(shy, shy))
        self.assertEqual((board, len(record["attempts"])), (BOARD, 2))

    def test_a_beat_about_something_else_goes_back(self) -> None:
        stray = changed()
        stray["beats"][1]["purpose"] = "Live departures and offline use"
        board, _ = direct.storyboard(BRIEF, writer({**stray, "missing": []}, {**BOARD, "missing": []}))
        self.assertEqual(board, BOARD)
        self.assertIn("'Live departures and offline use' says nothing from this brief", ScriptedWriter.seen[1][-1]["content"])

    def test_a_storyboard_for_another_language_is_not_judged_by_english_words(self) -> None:
        brief = "Werbefilm für die Saatgutbibliothek Millbrook. Mitglieder leihen im Frühling Samen. Ruf uns an!"
        beats = [{"shot": "question", "role": "hook", "purpose": "Can you borrow a garden?"},
                 {"shot": "statement", "role": "turn", "purpose": "Members lend each other plants"}, BOARD["beats"][-1]]
        board = {**BOARD, "brand": None, "beats": beats}
        self.assertEqual(direct.storyboard(brief, writer({**board, "missing": []}))[1]["by"], "writer")
        blueprint = direct.compose(board, brief=brief)
        self.assertEqual(check_values(blueprint, slot_contracts(blueprint), {"turn_line": "Ruf uns heute noch an"}, brief), [])

    def test_a_number_shot_takes_a_number_the_brief_offers(self) -> None:
        wrong = changed()
        wrong["beats"][2]["number"] = 98
        self.assertEqual(direct.storyboard(BRIEF, writer({**wrong, "missing": []}))[0], BOARD)
        plain = "How bread rises: wild yeast eats sugar and makes gas."
        flour = [{**beat, "purpose": "Yeast makes gas"} for beat in wrong["beats"]]
        without = {**BOARD, "brand": None, "missing": [], "beats": flour}
        fixed = {**without, "beats": [flour[0], flour[1], flour[3]]}
        board, _ = direct.storyboard(plain, writer(without, fixed))
        self.assertNotIn("number", [b["shot"] for b in board["beats"]])
        self.assertIn("the brief states no number(s)", ScriptedWriter.seen[1][-1]["content"])

    def test_facts_the_brief_lacks_are_refused(self) -> None:
        cases = {"does not appear in the brief": changed(brand="Seedify"),
                 "states 1 number": changed(beats=[BOARD["beats"][2], BOARD["beats"][0], BOARD["beats"][2], BOARD["beats"][3]]),
                 "3 to 9|too short|non-empty|should be": changed(beats=BOARD["beats"][:1]),
                 "all staged as": changed(beats=[{"shot": "statement", "role": f"line {n}", "purpose": "Say it"}
                                                 for n in range(3)] + BOARD["beats"][3:])}
        for message, board in cases.items():
            with self.subTest(message=message):
                self.assertRegex(" ".join(i["problem"] for i in direct.storyboard_issues(board, BRIEF)), message)

    def test_the_asked_length_has_to_fit_the_shots(self) -> None:
        self.assertEqual(direct.storyboard_issues(BOARD, BRIEF, 26), [])
        self.assertIn("add a beat", direct.storyboard_issues(BOARD, BRIEF, 80)[0]["problem"])
        self.assertIn("fewer or shorter", direct.storyboard_issues(BOARD, BRIEF, 10)[0]["problem"])


class ComposeTests(unittest.TestCase):
    def test_every_arc_composes_into_a_valid_template_in_every_shape(self) -> None:
        for name in arcs.discover():
            for aspect in direct.SIZES:
                with self.subTest(arc=name, aspect=aspect):
                    blueprint = direct.compose(direct.from_arc(name), aspect=aspect)
                    self.assertEqual(validate_blueprint(blueprint), [])
                    self.assertEqual(len(blueprint["output"]["formats"]), 2)

    def test_it_is_repeatable_and_says_nobody_reviewed_it(self) -> None:
        first, second = (direct.compose(BOARD, seconds=26, brief=BRIEF) for _ in range(2))
        self.assertEqual(first, second)
        self.assertEqual(first["scenes"][0]["duration_frames"], 780)
        self.assertIn("no person has reviewed", first["description"])
        self.assertEqual([g["mode"] for g in first["quality_gates"]].count("human"), 1)

    def test_a_number_beat_is_dropped_when_the_brief_has_no_number(self) -> None:
        plain = "Explain how bread rises: wild yeast eats sugar and makes gas."
        self.assertNotIn("number", [b["shot"] for b in direct.from_arc("how-it-works", brief=plain)["beats"]])
        self.assertIn("number", [b["shot"] for b in direct.from_arc("how-it-works", brief=BRIEF)["beats"]])

    def test_text_from_a_storyboard_never_becomes_a_slot_or_markup(self) -> None:
        board = changed(title="Win {{hook_line}} <b>now</b>")
        board["beats"][0] |= {"role": "../../x {{y}}", "purpose": "Say {{close_name}} twice"}
        blueprint = direct.compose(board, brief=BRIEF)
        self.assertEqual(validate_blueprint(blueprint), [])
        self.assertNotIn("{{", blueprint["title"] + json.dumps([i["description"] for i in blueprint["inputs"].values()]))
        self.assertRegex(blueprint["id"], r"^film\.[a-z0-9-]+$")

    def test_writers_see_real_limits_for_copy_inside_a_shot_list(self) -> None:
        contracts = slot_contracts(direct.compose(BOARD, brief=BRIEF))
        self.assertEqual(contracts["loop_1"]["max_chars"], 26)
        self.assertTrue(contracts["loop_1"]["on_screen"])
        self.assertIn("at most 26 characters", contracts["loop_1"]["uses"][0])

    def test_copy_at_every_limit_can_still_be_read(self) -> None:
        for kind in direct.STAGINGS:
            opening = {"shot": "object" if kind == "question" else "question", "role": "open", "purpose": "Members borrow seeds"}
            for length in direct.LENGTHS:
                least, most = direct.ITEMS.get(kind, (0, 0))
                for items in range(least, most + 1):
                    beat = {"shot": kind, "role": "it", "purpose": "340 packets went out", "length": length,
                            **({"items": items} if items else {})}
                    beats = [opening, opening | {"role": "next"}, beat]
                    if kind != "signoff":
                        beats.append({"shot": "signoff", "role": "close", "purpose": "The library"})
                    natural = sum(direct._seconds(beats))
                    for seconds in (None, natural * 0.91, natural * 1.4):
                        with self.subTest(kind=kind, length=length, items=items, seconds=seconds):
                            blueprint, settled = direct.compose_film(changed(beats=beats), brief=BRIEF, seconds=seconds)
                            recipe = blueprint["inputs"]["scene"]["produce"]["request"]
                            shot = recipe["params"]["shots"][2]
                            text = [shot.get(k) for k in ("text", "detail", "left", "right", "cta")]
                            text += [i.get(k) for i in shot.get("items", []) for k in ("label", "detail")]
                            longest = [len(settled[t[2:-2]]) if t[2:-2] in settled else
                                       blueprint["inputs"][t[2:-2]]["max_chars"] for t in text if t]
                            self.assertLessEqual(0.7 + (sum(longest) + len(longest) - 1) / 22, shot["seconds"])

    def test_copy_may_not_bring_its_own_numbers(self) -> None:
        blueprint = direct.compose(BOARD, brief=BRIEF)
        contracts = slot_contracts(blueprint)
        self.assertEqual(check_values(blueprint, contracts, COPY, BRIEF), [])
        issue, = check_values(blueprint, contracts, {**COPY, "loop_1_detail": "Over 500 kinds of seed"}, BRIEF)
        self.assertIn("500, which the brief does not state", issue["problem"])
        self.assertEqual(check_values(blueprint, contracts, {**COPY, "loop_1_detail": "340 packets to pick from"}, BRIEF), [])

    def test_the_brief_settles_what_a_writer_would_have_to_copy(self) -> None:
        blueprint, settled = direct.compose_film(BOARD, brief=BRIEF)
        self.assertEqual(settled, {"look": "paper-print", "energy": "calm-tech", "scale_number": 340, "scale_unit": "",
                                   "scale_label": "packets went out", "close_name": "Millbrook Seed Library",
                                   "close_button": "Borrow a packet"})
        self.assertEqual(blueprint["inputs"]["scale_label"]["default"], "packets went out")

    def test_every_cockpit_gets_what_the_brief_settled(self) -> None:
        blueprint, settled = direct.compose_film(BOARD, brief=BRIEF)
        with tempfile.TemporaryDirectory() as directory:
            path = direct.save(blueprint, BOARD, Path(directory), settled=settled, brief=BRIEF)
            self.assertEqual(direct.settled_inputs(path, BRIEF + "\n"), settled)
            self.assertEqual(direct.settled_inputs(path, "Another brief"), {})
            self.assertEqual(direct.settled_inputs(Path(directory) / "elsewhere" / "blueprint.json", BRIEF), {})

    def test_a_film_without_a_brand_gets_a_title_from_the_brief(self) -> None:
        board = changed(brand=None, title="The Seedify garden library")
        blueprint = direct.compose(board, brief=BRIEF)
        self.assertEqual(blueprint["inputs"]["close_name"]["default"], "The library")
        contracts = slot_contracts(blueprint)
        copy_ = {k: v for k, v in COPY.items() if k != "close_name"}
        issue, = check_values(blueprint, contracts, {**copy_, "close_name": "SeedNext Pro"}, BRIEF)
        self.assertIn("SeedNext, Pro", issue["problem"])
        self.assertEqual(check_values(blueprint, contracts, {**copy_, "close_name": "Borrow a vegetable"}, BRIEF), [])

    def test_a_line_must_be_finished_and_must_not_repeat_the_instructions(self) -> None:
        blueprint = direct.compose(changed(beats=[{"shot": "correction", "role": "myth", "purpose": "Seeds are not sold"},
                                                  *BOARD["beats"][1:]]), brief=BRIEF)
        contracts = slot_contracts(blueprint)
        lines = {"The claim as people say it": "repeats the instructions", "You have to buy the": "middle of a sentence",
                 "You have to buy the seeds": None}
        for line, problem in lines.items():
            with self.subTest(line=line):
                issues = check_values(blueprint, contracts, {"myth_claim": line}, BRIEF)
                self.assertRegex(" ".join(i["problem"] for i in issues), problem or "^$")

    def test_a_number_never_stays_beside_another_numbers_words(self) -> None:
        brief = BRIEF + " There are 26 shelves."
        blueprint = direct.compose(BOARD, brief=brief)
        values = {**COPY, "scale_number": 26, "scale_label": "packets were lent"}
        with tempfile.TemporaryDirectory() as directory:
            path = direct.save(blueprint, BOARD, Path(directory))
            result = Filler(blueprint, path, writer(*[{"inputs": values, "missing": []}] * 3), brief=brief, layout=False).run()
        self.assertEqual(result.status, "complete", result.issues)
        self.assertNotIn("scale_number", result.job["inputs"])   # both fall back to the pair the brief states

    def test_the_ordinary_filler_completes_a_composed_template(self) -> None:
        blueprint = direct.compose(BOARD, brief=BRIEF)
        with tempfile.TemporaryDirectory() as directory:
            path = direct.save(blueprint, BOARD, Path(directory))
            result = Filler(blueprint, path, writer({"inputs": COPY, "missing": []}), brief=BRIEF, layout=False,
                            pinned={"look": "paper-print", "energy": "calm-tech"}).run()
            self.assertEqual(result.status, "complete", result.issues)
            self.assertEqual(json.loads(path.with_name("storyboard.json").read_text())["storyboard"], BOARD)

    @unittest.skipUnless(HAS_BROWSER, "playwright required")
    def test_the_composed_film_lays_out_in_every_shape(self) -> None:
        from videogenome.layout_check import layout_issues
        self.assertEqual(layout_issues(direct.compose(BOARD, brief=BRIEF), COPY), [])

    def test_stagings_match_the_recipe(self) -> None:
        params = catalog.get("scene.directed-film").data["params"]["properties"]
        shot = params["shots"]["items"]["properties"]
        self.assertEqual(set(direct.STAGINGS), set(shot["kind"]["enum"]))
        self.assertEqual(set(direct.LOOKS), set(params["look"]["enum"]))
        self.assertEqual(set(direct.OBJECTS), set(shot["object"]["enum"]))
        self.assertEqual(direct.LONGEST, shot["seconds"]["maximum"])
        self.assertEqual(set(direct.ENERGIES), set(catalog.get("audio.pulse").data["presets"]))


class CockpitTests(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.service = Service(Profile.load(), Workspace(Path(temp.name)))

    def test_an_agent_designs_a_film_and_uses_the_normal_tools(self) -> None:
        server = Server(self.service)

        def tool(name: str, **arguments: object) -> dict:
            reply = server.handle({"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                                   "params": {"name": name, "arguments": arguments}})["result"]
            self.assertFalse(reply["isError"], reply["content"][0]["text"])
            return json.loads(reply["content"][0]["text"])
        refused = tool("design_film", storyboard=changed(brand="Seedify"), brief=BRIEF)
        self.assertFalse(refused["ok"])
        designed = tool("design_film", storyboard=BOARD, brief=BRIEF)
        self.assertTrue(designed["ok"])
        self.assertIn("loop_1", tool("template", id=designed["template"])["slots"])
        self.assertIn(designed["template"], {t["id"] for t in tool("templates")})
        wrong = self.service.check_inputs(designed["template"], {**COPY, "close_name": "Seedify"}, BRIEF)
        self.assertEqual([i["slots"] for i in wrong["issues"]], [["close_name"]])

    def test_a_person_can_plan_from_an_arc_without_any_model(self) -> None:
        plan = self.service.plan_film(BRIEF, arc="pas", look="flat-pop", aspect="16x9")
        self.assertEqual((plan["look"], plan["story"][0]["role"]), ("flat-pop", "problem"))
        self.assertEqual(self.service.template(plan["template"])["formats"][0]["label"], "16:9")
        with self.assertRaisesRegex(PluginError, "VIDEOGENOME_LLM_URL"):
            self.service.plan_film(BRIEF)


class AnyModelTests(unittest.TestCase):
    def test_the_environment_names_a_model_when_the_pipeline_does_not(self) -> None:
        with mock.patch.dict(os.environ, {"VIDEOGENOME_LLM_URL": "http://127.0.0.1:9/v1", "VIDEOGENOME_LLM_MODEL": "any"}):
            profile = Profile.load()
            self.assertIsInstance(profile.writer(), OpenAIChatWriter)
            self.assertEqual(profile.describe()["writer"], "openai-chat")
        with mock.patch.dict(os.environ, {"VIDEOGENOME_LLM_COMMAND": "some-llm --model 'a b'"}):
            chosen = Profile.load().writer()
            self.assertIsInstance(chosen, CommandWriter)
            self.assertEqual(chosen.config["argv"], ["some-llm", "--model", "a b"])

    def test_compared_models_do_not_share_a_writer(self) -> None:
        with mock.patch.dict(os.environ, {"VIDEOGENOME_LLM_URL": "http://127.0.0.1:9/v1", "VIDEOGENOME_LLM_MODEL": "a"}):
            profile = Profile.load()
            chosen = [profile.writer().config["model_id"], *(profile.with_model(m).writer().config["model_id"] for m in "bc")]
        self.assertEqual(chosen, ["a", "b", "c"])

    def test_the_bench_covers_briefs_without_a_template(self) -> None:
        entry = {"id": "seeds", "template": "film", "brief": BRIEF}
        with tempfile.TemporaryDirectory() as directory:
            suite = Path(directory) / "suite.json"
            suite.write_text(json.dumps({"suite_schema": "0.1.0", "briefs": [
                entry, {"id": "thin", "template": "film", "brief": "Make something premium.", "expect": "incomplete"}]}))
            thin = {**BOARD, "brand": None, "missing": ["the subject"]}
            scripted = writer({**BOARD, "missing": []}, {"inputs": COPY, "missing": []}, thin, thin)
            with mock.patch.object(Profile, "writer", return_value=scripted):
                report = run_bench(suite, Profile.load(), log=lambda _: None)
        self.assertEqual((report["summary"]["as_expected"], report["summary"]["own_story_rate"]), (2, 1.0), report["results"])
        self.assertEqual(report["results"][0]["story"], "question > journey > number > signoff")

    def test_half_a_connection_is_explained(self) -> None:
        self.assertIsNone(writer_from_environment({}))
        for environ, message in (({"VIDEOGENOME_LLM_URL": "http://x"}, "Set both"),
                                 ({"VIDEOGENOME_LLM_URL": "http://x", "VIDEOGENOME_LLM_COMMAND": "y"}, "not both")):
            with self.subTest(environ=environ), self.assertRaisesRegex(PluginError, message):
                writer_from_environment(environ)

    def test_a_server_without_schemas_or_temperature_still_works(self) -> None:
        seen = []

        class Picky(BaseHTTPRequestHandler):
            def do_POST(self) -> None:  # noqa: N802
                body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                seen.append(body)
                refused = "response_format" in body or "temperature" in body
                data = json.dumps({"error": "unsupported parameter"} if refused else
                                  {"choices": [{"message": {"content": "{}"}}]}).encode()
                self.send_response(400 if refused else 200)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def log_message(self, *args: object) -> None:
                pass

        server = _Server(Picky)
        try:
            chat = OpenAIChatWriter("w", {"base_url": server.url + "/v1", "model_id": "m"})
            for _ in range(2):
                written = chat.write("SYS", [{"role": "user", "content": "x"}], {"type": "object", "title": "SHAPE"})
        finally:
            server.close()
        self.assertEqual(len(seen), 5)   # four shapes tried once, then straight to the one that worked
        self.assertIn("SHAPE", seen[-1]["messages"][0]["content"])
        self.assertEqual(written.metadata["structured_output"], "none")


if __name__ == "__main__":
    unittest.main()
