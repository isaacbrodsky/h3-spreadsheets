# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""The types of the parts of this UNO module that the extension uses."""

from typing import Literal, overload

from com.sun.star.bridge import XUnoUrlResolver
from com.sun.star.deployment import XExtensionManager
from com.sun.star.frame import XDesktop

class Exception(BaseException): ...

class XComponentContext:
    ServiceManager: _ServiceManager
    def getValueByName(
        self, Name: Literal["/singletons/com.sun.star.deployment.ExtensionManager"]
    ) -> XExtensionManager: ...

class _ServiceManager:
    @overload
    def createInstanceWithContext(
        self,
        ServiceSpecifier: Literal["com.sun.star.bridge.UnoUrlResolver"],
        Context: XComponentContext,
    ) -> XUnoUrlResolver: ...
    @overload
    def createInstanceWithContext(
        self,
        ServiceSpecifier: Literal["com.sun.star.frame.Desktop"],
        Context: XComponentContext,
    ) -> XDesktop: ...
