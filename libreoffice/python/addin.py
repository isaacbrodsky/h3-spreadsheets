# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Defines the UNO component that Calc loads.

Its methods are the functions in functions.json. Each passes its arguments to
the runtime.
"""

import sys
from collections.abc import Callable
from pathlib import Path
from typing import cast

import uno
import unohelper
from com.sun.star.uno import XComponentContext

# LibreOffice puts the pythonpath directory next to this file on sys.path.
from h3_spreadsheets.definition import Argument, Rows, Signature, read_signatures
from h3_spreadsheets.target import current_target

HERE = Path(__file__).absolute().parent

# Checks the version of Python when the extension is installed.
_target = current_target()
_library = HERE / "lib" / _target
if not _library.is_dir():
    raise ImportError(
        "The H3 functions do not support the Python in this LibreOffice (%s)" % _target
    )
if str(_library) not in sys.path:
    sys.path.insert(0, str(_library))

from h3_spreadsheets.functions import create_runtime  # noqa: E402
from h3_spreadsheets.runtime import Runtime  # noqa: E402

SIGNATURES = read_signatures(HERE / "functions.json")

_component: type[object] | None = None


def _method(runtime: Runtime, function: Signature) -> Callable[..., Rows]:
    name = function["name"]
    repeating = any(param["repeating"] for param in function["params"])

    def method(self: object, *args: Argument) -> Rows:
        if repeating:
            # Calc passes the arguments of a repeating parameter as one sequence.
            repeated = cast(tuple[Argument, ...] | None, args[-1])
            args = args[:-1] + (repeated or ())
        # Calc shows any exception as #VALUE!, without its message.
        return runtime.call(name, args)

    return method


def _create(context: XComponentContext) -> object:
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
        # The interface is only known when this runs.
        _component = type("Functions", bases, methods)  # ty: ignore[unsupported-dynamic-base]
    return _component()


g_ImplementationHelper = unohelper.ImplementationHelper()
g_ImplementationHelper.addImplementation(
    _create,
    SIGNATURES["service"],
    (SIGNATURES["service"], "com.sun.star.sheet.AddIn"),
)
