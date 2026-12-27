import unittest
from unittest.mock import patch

from videogenome.doctor import diagnose


class DoctorTests(unittest.TestCase):
    def test_empty_version_output_does_not_hide_the_other_tool(self):
        for empty_tool, output in (("ffmpeg", ""), ("ffprobe", " \t\n ")):
            with self.subTest(empty_tool=empty_tool):
                def version(command):
                    if command[1] == "-version":
                        return output if command[0] == empty_tool else f"{command[0]} version 8\nbuild flags\n"
                    return ""

                with patch("videogenome.doctor.shutil.which",
                           side_effect=lambda name: name if name in ("ffmpeg", "ffprobe") else None), \
                     patch("videogenome.doctor._output", side_effect=version):
                    rows = {check: (status, detail) for status, check, detail in diagnose()}

                self.assertEqual(rows[empty_tool], ("FAIL", "version command returned no output"))
                healthy_tool = "ffprobe" if empty_tool == "ffmpeg" else "ffmpeg"
                self.assertEqual(rows[healthy_tool], ("OK", f"{healthy_tool} version 8"))

    def test_missing_tools_keep_their_existing_diagnostic(self):
        with patch("videogenome.doctor.shutil.which", return_value=None), \
             patch("videogenome.doctor._output") as output:
            rows = {check: (status, detail) for status, check, detail in diagnose()}

        self.assertEqual(rows["ffmpeg"], ("FAIL", "not found on PATH"))
        self.assertEqual(rows["ffprobe"], ("FAIL", "not found on PATH"))
        output.assert_not_called()
