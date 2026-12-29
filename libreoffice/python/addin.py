# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""The UNO component that Calc loads.

Its methods are the functions in functions.json. Each passes its arguments to
the runtime.
"""

import json
import os
import sys

import uno
import unohelper

# LibreOffice puts the pythonpath directory next to this file on sys.path.
from h3_spreadsheets.target import current_target

HERE = os.path.dirname(os.path.abspath(__file__))

# This runs when the extension is installed, so that an unsupported version of
# Python is reported then and not as an error in each cell.
_target = current_target()
_library = os.path.join(HERE, "lib", _target)
if not os.path.isdir(_library):
    raise ImportError(
        "The H3 functions do not support the Python in this LibreOffice (%s)" % _target
    )
if _library not in sys.path:
    sys.path.insert(0, _library)

from h3_spreadsheets.functions import create_runtime  # noqa: E402

with open(os.path.join(HERE, "functions.json"), encoding="utf-8") as file:
    SIGNATURES = json.load(file)

_component = None


def _method(runtime, function):
    name = function["name"]
    repeating = any(param["repeating"] for param in function["params"])

    def method(self, *args):
        if repeating:
            args = args[:-1] + tuple(args[-1] or ())
        # Calc shows any exception as #VALUE!, without its message.
        return runtime.call(name, args)

    return method


def _create(context):
    """Creates the component.

    LibreOffice does not know the interface until the extension is installed,
    so the class cannot be made when this file is loaded.
    """
    global _component
    if _component is None:
        runtime = create_runtime(SIGNATURES["functions"])
        methods = {
            function["method"]: _method(runtime, function)
            for function in SIGNATURES["functions"]
        }
        bases = (unohelper.Base, uno.getClass(SIGNATURES["interface"]))
        _component = type("Functions", bases, methods)
    return _component()


g_ImplementationHelper = unohelper.ImplementationHelper()
g_ImplementationHelper.addImplementation(
    _create,
    SIGNATURES["service"],
    (SIGNATURES["service"], "com.sun.star.sheet.AddIn"),
)
