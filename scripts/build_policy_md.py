#!/usr/bin/env python3
"""Regenerate data/policy_md.js from the markdown files in data/policies/.

The demo renders the full policy document with marked.js, so the document text
must live in a JavaScript file. Browsers block fetch() on file:// URLs, which is
how the demo is opened at a conference, so the markdown is wrapped into a
`window.POLICY_MD` object instead of loaded on demand.

Usage:
    python3 scripts/build_policy_md.py
"""

from __future__ import annotations

import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
POLICIES = ROOT / "data" / "policies"
OUT = ROOT / "data" / "policy_md.js"

# Use case id -> markdown file shown in the Policy column
SOURCES = {
    "01_healthcare_us": "rdash-nhs.md",
    "02_banking_eu": "fs-isac.md",
}


def escape(text: str) -> str:
    """Escape the characters that would terminate the JavaScript template literal."""
    return text.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")


def main() -> int:
    lines = ["window.POLICY_MD = {};"]
    for use_case, filename in SOURCES.items():
        path = POLICIES / filename
        if not path.exists():
            raise SystemExit(f"Missing policy document: {path}")
        body = escape(path.read_text())
        lines.append(f"window.POLICY_MD[{json.dumps(use_case)}] = `{body}`;")
        print(f"{use_case}: {len(body)} chars from {filename}")
    OUT.write_text("\n".join(lines) + "\n")
    print(f"Wrote {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
