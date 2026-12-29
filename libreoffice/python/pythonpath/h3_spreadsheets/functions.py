# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Implements the functions with h3-py.

Each takes the arguments and returns the result of the function with the same
name in functions/*.ts. SUPPORTED in libreoffice/generate.ts lists them.
"""

import h3

from .runtime import Runtime

IMPLEMENTATIONS = {
    "LATLNG_TO_CELL": h3.latlng_to_cell,
    "CELL_TO_LATLNG": lambda cell: [h3.cell_to_latlng(cell)],
    "CONSTRUCT_CELL": lambda base_cell, digits: h3.construct_cell(base_cell, *digits),
    "COMPACT_CELLS": h3.compact_cells,
    "GRID_DISK": h3.grid_disk,
}

# Counts the rows of a result, to refuse a large one before computing it.
SIZES = {
    # H3 reports a negative k.
    "GRID_DISK": lambda origin, k: 3 * k * (k + 1) + 1 if k > 0 else 1,
}


def create_runtime(signatures):
    return Runtime(signatures, IMPLEMENTATIONS, SIZES, {"cell": h3.is_valid_cell})
