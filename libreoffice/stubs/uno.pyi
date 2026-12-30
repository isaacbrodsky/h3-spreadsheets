# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""The types of the parts of LibreOffice's uno module that the extension uses."""

from com.sun.star.uno import XComponentContext

def getComponentContext() -> XComponentContext: ...
def getClass(typeName: str) -> type[object]: ...
