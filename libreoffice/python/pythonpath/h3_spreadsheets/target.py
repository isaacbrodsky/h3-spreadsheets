# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Names the build of h3-py that this Python can load."""

import sys
import sysconfig

_SYSTEMS = {"linux": "linux", "darwin": "macos", "win32": "windows"}
_MACHINES = {"amd64": "x86_64", "arm64": "arm64", "aarch64": "aarch64"}


def current_target() -> str:
    """Returns the target in build.ts to load, such as cp312-linux-x86_64."""
    # On Windows and macOS this is the platform of Python itself, which can
    # differ from that of the computer when it is emulated.
    machine = sysconfig.get_platform().split("-")[-1]
    if machine == "universal2":
        import platform

        machine = platform.machine()
    system = _SYSTEMS.get(sys.platform, sys.platform)
    # A build of Python without the global lock needs its own build of h3-py.
    threads = "t" if sysconfig.get_config_var("Py_GIL_DISABLED") else ""
    return "cp%d%d%s-%s-%s" % (
        *sys.version_info[:2],
        threads,
        system,
        _MACHINES.get(machine, machine),
    )
