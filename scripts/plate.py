#!/usr/bin/env python3
"""Shim. The reader is scripts/reader.py. Ralph is not the value source."""
import sys
from reader import main

if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
