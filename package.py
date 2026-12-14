"""Build the Chrome ZIP from an explicit list of runtime files (Python 3.9+)."""

import hashlib
import json
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent


def build(output):
    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    files = {
        "manifest.json",
        "INSTALL.md",
        "LICENSE",
        "KaTeX-LICENSE.txt",
        "markdown-it-LICENSE.txt",
        manifest["background"]["service_worker"],
        *manifest["icons"].values(),
    }
    for script in manifest["content_scripts"]:
        files.update(script["js"])

    for name in files:
        path = ROOT / name
        if path.name != name or not path.is_file() or path.is_symlink():
            raise ValueError(f"Unexpected release file {name!r}")

    output.mkdir(parents=True, exist_ok=True)
    archive = output / f"ChatGPT-Minimap-{manifest['version']}.zip"
    with ZipFile(archive, "w") as package:
        for name in sorted(files):
            entry = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            package.writestr(entry, (ROOT / name).read_bytes(), ZIP_DEFLATED, 9)
    print(hashlib.sha256(archive.read_bytes()).hexdigest(), archive.name, sep="  ")


if __name__ == "__main__":
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "dist")
