#!/usr/bin/env python3
"""Install the screenshot-annotator skill with the tool's absolute path filled in."""

from __future__ import annotations

import argparse
from pathlib import Path

PLACEHOLDER = "{{TOOLKIT_ROOT}}"


def get_toolkit_root() -> Path:
    return Path(__file__).resolve().parent.parent


def render_skill(template: str, toolkit_root: Path) -> str:
    return template.replace(PLACEHOLDER, str(toolkit_root))


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Render SKILL.md with the current toolkit path and install it for a coding agent."
    )
    parser.add_argument(
        "--output",
        type=Path,
        help="Explicit target SKILL.md path. Overrides --skill-dir and --name.",
    )
    parser.add_argument(
        "--skill-dir",
        type=Path,
        default=Path.home() / ".pi" / "agent" / "skills",
        help="Parent skills directory (default: ~/.pi/agent/skills).",
    )
    parser.add_argument(
        "--name",
        default="screenshot-annotator",
        help="Skill directory name under --skill-dir (default: screenshot-annotator).",
    )
    args = parser.parse_args()

    toolkit_root = get_toolkit_root()
    template_path = toolkit_root / "SKILL.md"
    if not template_path.is_file():
        parser.error(f"SKILL.md template not found: {template_path}")

    template = template_path.read_text(encoding="utf-8")
    if PLACEHOLDER not in template:
        parser.error(f"Template does not contain {PLACEHOLDER}: {template_path}")

    rendered = render_skill(template, toolkit_root)
    destination = args.output or (args.skill_dir / args.name / "SKILL.md")
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(rendered, encoding="utf-8")

    print(f"Toolkit root: {toolkit_root}")
    print(f"Installed skill: {destination}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
