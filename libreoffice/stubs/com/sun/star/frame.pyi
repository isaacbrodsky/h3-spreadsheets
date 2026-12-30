# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""The types of the parts of this UNO module that the extension uses."""

from com.sun.star.beans import PropertyValue
from com.sun.star.sheet import XSpreadsheetDocument

class XDesktop:
    # It returns any kind of document. The tests only open spreadsheets.
    def loadComponentFromURL(
        self,
        URL: str,
        TargetFrameName: str,
        SearchFlags: int,
        Arguments: tuple[PropertyValue, ...],
    ) -> XSpreadsheetDocument: ...
    def terminate(self) -> bool: ...
