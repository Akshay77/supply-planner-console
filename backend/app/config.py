from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class AppPaths:
    repo_root: Path
    sample_data_dir: Path


def get_paths() -> AppPaths:
    repo_root = Path(__file__).resolve().parents[2]
    return AppPaths(repo_root=repo_root, sample_data_dir=repo_root / "data" / "sample")

