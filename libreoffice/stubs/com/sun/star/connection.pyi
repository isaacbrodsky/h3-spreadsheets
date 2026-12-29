# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""The types of the parts of this UNO module that the extension uses."""

from com.sun.star.uno import Exception

class NoConnectException(Exception): ...
