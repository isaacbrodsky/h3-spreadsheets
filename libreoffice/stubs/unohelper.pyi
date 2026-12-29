# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""The types of the parts of LibreOffice's unohelper module that the extension uses."""

from collections.abc import Callable

from com.sun.star.uno import XComponentContext

class Base: ...

class ImplementationHelper:
    def addImplementation(
        self,
        ctor: Callable[[XComponentContext], object],
        implementationName: str,
        serviceNames: tuple[str, ...],
    ) -> None: ...
