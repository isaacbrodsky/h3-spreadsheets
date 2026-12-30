# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""The types of the parts of this UNO module that the extension uses."""

class XPackage:
    def getDisplayName(self) -> str: ...
    def getDescription(self) -> str: ...

class XExtensionManager:
    # There is one result for each place an extension can be installed.
    def getExtensionsWithSameIdentifier(
        self, aIdentifier: str, aFileName: str, xCmdEnv: None
    ) -> tuple[XPackage | None, ...]: ...
