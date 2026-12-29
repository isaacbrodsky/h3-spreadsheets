# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Tests the names of the h3-py builds."""

import unittest
from unittest import mock

import test_runtime  # noqa: F401  Makes h3_spreadsheets importable.

from h3_spreadsheets.target import current_target


class TargetTest(unittest.TestCase):
    def test_targets(self) -> None:
        for system, platform, no_gil, expected in (
            ("linux", "linux-x86_64", 0, "cp312-linux-x86_64"),
            ("linux", "linux-aarch64", None, "cp312-linux-aarch64"),
            ("darwin", "macosx-11.0-arm64", 0, "cp312-macos-arm64"),
            # The Python is for both processors, and runs on this one.
            ("darwin", "macosx-10.13-universal2", 0, "cp312-macos-arm64"),
            ("win32", "win-amd64", 0, "cp312-windows-x86_64"),
            ("win32", "win-arm64", 0, "cp312-windows-arm64"),
            ("linux", "linux-x86_64", 1, "cp312t-linux-x86_64"),
            # There is no build for these.
            ("win32", "win32", 0, "cp312-windows-win32"),
            ("freebsd14", "freebsd-14.0-amd64", 0, "cp312-freebsd14-x86_64"),
        ):
            with (
                self.subTest(platform, no_gil=no_gil),
                mock.patch("sys.platform", system),
                mock.patch("sys.version_info", (3, 12, 3)),
                mock.patch("sysconfig.get_platform", return_value=platform),
                mock.patch("sysconfig.get_config_var", return_value=no_gil),
                mock.patch("platform.machine", return_value="arm64"),
            ):
                self.assertEqual(current_target(), expected)


if __name__ == "__main__":
    unittest.main()
