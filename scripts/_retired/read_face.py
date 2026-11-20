#!/usr/bin/env python3
"""Shim. The reader is plate.py (identity-first, no Ralph prior)."""
from plate import main
import sys
raise SystemExit(main(sys.argv[1:]))
