"""Expire finished render and cache intermediates within this checkout."""

import argparse
import os
from pathlib import Path
import stat
import subprocess
import time

ROOT = Path(__file__).resolve().parents[1]
BINS = (Path("outputs/disposable"), Path(".runtime/disposable"))
DAY = 86400
RETENTION = 7 * DAY
SOFT_LIMIT = 10 * 1024**3


def local_path(root: Path, path: Path) -> bool:
    """Reject redirected paths, including Windows junctions and linked parents."""
    cursor = root
    for part in path.relative_to(root).parts:
        cursor /= part
        info = cursor.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
            return False
    return path.resolve(strict=True) == path


def candidates(root: Path):
    """Walk only disposable bins, skipping held folders, links and Blender sources."""
    for relative in BINS:
        folder = root / relative
        if not folder.is_dir() or not local_path(root, folder):
            continue
        for current, dirs, files in os.walk(folder):
            parent = Path(current)
            if (parent / ".keep").exists() or (parent / ".git").exists():
                dirs.clear()
                continue
            dirs[:] = [name for name in dirs if local_path(root, parent / name)]
            for name in files:
                path = parent / name
                if ".blend" in name.lower() or not local_path(root, path):
                    continue
                info = path.lstat()
                if stat.S_ISREG(info.st_mode) and info.st_nlink == 1:
                    yield path, info


def clean(root: Path, apply: bool) -> tuple[int, int]:
    """Expire oldest scratch files first, leaving at least one day for recovery."""
    root = root.resolve(strict=True)
    if not (root / ".git").is_dir():
        raise ValueError("Expected a standalone Git project")
    tracked = subprocess.check_output(["git", "-C", str(root), "ls-files", "-z", "--", *BINS])
    if tracked:
        raise ValueError("Tracked files in disposable storage. Review before cleanup.")
    items = sorted(candidates(root), key=lambda item: item[1].st_mtime)
    remaining = sum(info.st_size for _, info in items)
    now = time.time()
    count = size = 0
    for path, info in items:
        age = now - info.st_mtime
        if age < DAY or (age < RETENTION and remaining <= SOFT_LIMIT):
            break
        if not local_path(root, path) or path.lstat() != info:
            continue
        if apply:
            path.unlink()
        remaining -= info.st_size
        size += info.st_size
        count += 1
    return count, size


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="Delete eligible files")
    args = parser.parse_args()
    count, size = clean(ROOT, args.apply)
    print(f"{'Removed' if args.apply else 'Would remove'} {count} files ({size} bytes)")
