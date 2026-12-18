#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Work ↔ DSHPlugins 能力目录双向实时同步（仅标准库）。

同步范围（两个仓库根下的同名目录，互相镜像）：
  .codebuddy/   CodeBuddy 能力套件（workflow skill / commands / rules / agents）
  .workflow/    workflow 痕迹目录骨架

约定：
  - 默认源为脚本所在仓库的兄弟目录 ../Work（即 /root/Work），默认目标为当前仓库根（/root/DSHPlugins）
  - 轮询间隔默认 0.5 秒；任一侧新增 / 修改 / 删除文件都会在下一轮同步到另一侧
  - 任一侧整个镜像目录缺失时，以存在的一侧重建（避免误删整棵树）
  - 两侧同时改动同一文件且内容不同时：保留较新 mtime 一侧，另一侧备份到
    <state_dir>/conflicts/ 并在日志中记录冲突；不会静默丢数据
  - 状态、锁与日志默认放在 <target>/.tmp/work-cb-sync/

用法：
  python3 scripts/sync-work-capabilities.py                 # 常驻双向同步（默认）
  python3 scripts/sync-work-capabilities.py --once          # 只执行一次校准后退出
  python3 scripts/sync-work-capabilities.py --interval 1    # 调整轮询间隔（秒）
  python3 scripts/sync-work-capabilities.py --source /path/to/Work --target /path/to/DSHPlugins
"""
from __future__ import annotations

import argparse
import fcntl
import hashlib
import json
import os
import signal
import sys
import time
from datetime import datetime
from pathlib import Path

MIRROR_DIRS = (".codebuddy", ".workflow")
SKIP_DIRS = {".git", "__pycache__", "node_modules"}
SKIP_NAMES = {".DS_Store"}
SKIP_SUFFIXES = (".pyc", ".pyo")
TMP_PREFIX = ".sync-tmp-"
LOG_MAX_BYTES = 1024 * 1024


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def scan_tree(root: Path) -> dict:
    """扫描镜像目录，返回 {rel: {hash, mode, mtime}}；跳过缓存/临时/软链。"""
    result = {}
    if not root.is_dir():
        return result
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS)
        for fn in sorted(filenames):
            if fn in SKIP_NAMES or fn.startswith(TMP_PREFIX):
                continue
            if fn.endswith(SKIP_SUFFIXES):
                continue
            path = Path(dirpath) / fn
            if path.is_symlink() or not path.is_file():
                continue
            try:
                st = path.stat()
                digest = sha256_file(path)
            except (FileNotFoundError, OSError):
                continue
            rel = path.relative_to(root).as_posix()
            result[rel] = {
                "hash": digest,
                "mode": st.st_mode & 0o777,
                "mtime": st.st_mtime_ns,
            }
    return result


def sig(entry: dict) -> str:
    return f"{entry['mode']:o}:{entry['hash']}"


def atomic_write(dest: Path, data: bytes, mode: int) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.parent / f"{TMP_PREFIX}{os.getpid()}-{dest.name}"
    try:
        with tmp.open("wb") as fh:
            fh.write(data)
            fh.flush()
            os.fsync(fh.fileno())
        os.chmod(tmp, mode)
        os.replace(tmp, dest)
    finally:
        try:
            if tmp.exists():
                tmp.unlink()
        except OSError:
            pass


def prune_empty_dirs(root: Path) -> None:
    if not root.is_dir():
        return
    for dirpath, dirnames, _filenames in os.walk(root, topdown=False):
        for d in dirnames:
            if d in SKIP_DIRS:
                continue
            p = Path(dirpath) / d
            try:
                p.rmdir()
            except OSError:
                pass


class Syncer:
    def __init__(self, source: Path, target: Path, state_dir: Path, quiet: bool = False):
        self.source = source
        self.target = target
        self.state_dir = state_dir
        self.state_file = state_dir / "state.json"
        self.log_file = state_dir / "sync.log"
        self.conflict_dir = state_dir / "conflicts"
        self.quiet = quiet
        self.state_dir.mkdir(parents=True, exist_ok=True)
        self.conflict_dir.mkdir(parents=True, exist_ok=True)
        self.state = self._load_state()
        self._last_missing_log = set()

    def _load_state(self) -> dict:
        try:
            data = json.loads(self.state_file.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("files"), dict):
                return dict(data["files"])
        except (FileNotFoundError, json.JSONDecodeError, OSError):
            pass
        return {}

    def _save_state(self) -> None:
        payload = json.dumps({"version": 1, "files": self.state}, ensure_ascii=False, indent=2)
        atomic_write(self.state_file, (payload + "\n").encode("utf-8"), 0o644)

    def log(self, msg: str) -> None:
        line = f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
        if not self.quiet:
            print(line, flush=True)
        try:
            if self.log_file.exists() and self.log_file.stat().st_size > LOG_MAX_BYTES:
                rotated = self.log_file.with_suffix(".log.1")
                os.replace(self.log_file, rotated)
            with self.log_file.open("a", encoding="utf-8") as fh:
                fh.write(line + "\n")
        except OSError:
            pass

    def _note_missing(self, key: str, msg: str) -> None:
        if key not in self._last_missing_log:
            self._last_missing_log.add(key)
            self.log(msg)

    def _read_verified(self, path: Path, expected_hash: str) -> bytes | None:
        try:
            data = path.read_bytes()
        except OSError:
            return None
        if hashlib.sha256(data).hexdigest() != expected_hash:
            return None
        return data

    def _backup_conflict(self, rel_key: str, side: str, path: Path) -> None:
        if not path.is_file():
            return
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        safe = rel_key.replace("/", "__")
        dest = self.conflict_dir / f"{stamp}__{safe}.{side}"
        try:
            dest.write_bytes(path.read_bytes())
            self.log(f"conflict backup -> {dest}")
        except OSError as exc:
            self.log(f"conflict backup failed ({rel_key}): {exc}")

    def _copy_tree(self, src_base: Path, dst_base: Path, key_prefix: str, prefer_side: str) -> int:
        entries = scan_tree(src_base)
        count = 0
        for rel, entry in entries.items():
            data = self._read_verified(src_base / rel, entry["hash"])
            if data is None:
                continue
            try:
                atomic_write(dst_base / rel, data, entry["mode"])
            except OSError as exc:
                self.log(f"copy failed {key_prefix}/{rel}: {exc}")
                continue
            self.state[f"{key_prefix}/{rel}"] = sig(entry)
            count += 1
        if count:
            self.log(f"materialize {prefer_side}: {key_prefix} ({count} files)")
        return count

    def sync_mirror(self, name: str) -> bool:
        changed = False
        a_root = self.source / name
        b_root = self.target / name

        if a_root.is_dir() and not b_root.is_dir():
            self._copy_tree(a_root, b_root, name, "target from source")
            return True
        if b_root.is_dir() and not a_root.is_dir():
            self._copy_tree(b_root, a_root, name, "source from target")
            return True
        if not a_root.is_dir() and not b_root.is_dir():
            stale = [k for k in self.state if k.startswith(name + "/")]
            for k in stale:
                self.state.pop(k, None)
            return False

        a_map = scan_tree(a_root)
        b_map = scan_tree(b_root)
        keys = sorted(set(a_map) | set(b_map) | {k for k in self.state if k.startswith(name + "/")})

        for rel in keys:
            key = f"{name}/{rel}"
            ae = a_map.get(rel)
            be = b_map.get(rel)
            a_sig = sig(ae) if ae else None
            b_sig = sig(be) if be else None
            if a_sig == b_sig:
                if a_sig is None:
                    self.state.pop(key, None)
                else:
                    self.state[key] = a_sig
                continue

            prev = self.state.get(key)
            a_changed = a_sig != prev
            b_changed = b_sig != prev
            winner = None

            if a_changed and not b_changed:
                winner = "source"
            elif b_changed and not a_changed:
                winner = "target"
            else:
                # 双方都变了（或首次无状态且两边内容不同）：内容是真相，删除需避让
                if ae is None and be is not None:
                    winner = "target"
                    self.log(f"conflict {key}: source deleted but target modified -> keep target")
                elif be is None and ae is not None:
                    winner = "source"
                    self.log(f"conflict {key}: target deleted but source modified -> keep source")
                else:
                    a_newer = (ae or {}).get("mtime", 0) >= (be or {}).get("mtime", 0)
                    winner = "source" if a_newer else "target"
                    loser = "target" if winner == "source" else "source"
                    loser_path = (b_root if loser == "target" else a_root) / rel
                    self._backup_conflict(key, loser, loser_path)
                    self.log(f"conflict {key}: both changed -> keep {winner}")

            src_root, dst_root = (a_root, b_root) if winner == "source" else (b_root, a_root)
            entry = ae if winner == "source" else be
            if entry is None:
                try:
                    dst_root.joinpath(rel).unlink()
                except FileNotFoundError:
                    pass
                except OSError as exc:
                    self.log(f"delete failed {key}: {exc}")
                    continue
                self.state.pop(key, None)
                self.log(f"delete {key} -> {winner} removed it")
                changed = True
            else:
                data = self._read_verified(src_root / rel, entry["hash"])
                if data is None:
                    continue
                try:
                    atomic_write(dst_root / rel, data, entry["mode"])
                except OSError as exc:
                    self.log(f"write failed {key}: {exc}")
                    continue
                self.state[key] = sig(entry)
                self.log(f"sync {key} <- {winner}")
                changed = True

        prune_empty_dirs(a_root)
        prune_empty_dirs(b_root)
        return changed

    def run_once(self) -> bool:
        if not self.source.is_dir():
            self._note_missing("source", f"source missing: {self.source}")
            return False
        self._last_missing_log.discard("source")
        changed = False
        for name in MIRROR_DIRS:
            try:
                if self.sync_mirror(name):
                    changed = True
            except Exception as exc:  # 单目录异常不拖垮另一目录
                self.log(f"sync error on {name}: {exc}")
        self._save_state()
        return changed


def acquire_lock(state_dir: Path):
    state_dir.mkdir(parents=True, exist_ok=True)
    lock_path = state_dir / "sync.lock"
    fh = lock_path.open("a+")
    try:
        fcntl.flock(fh.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        fh.close()
        return None
    fh.seek(0)
    fh.truncate()
    fh.write(f"{os.getpid()}\n")
    fh.flush()
    return fh


def main() -> int:
    default_target = Path(__file__).resolve().parent.parent
    default_source = default_target.parent / "Work"
    default_state = default_target / ".tmp" / "work-cb-sync"

    parser = argparse.ArgumentParser(description="Work ↔ DSHPlugins 能力目录双向实时同步")
    parser.add_argument("--source", default=str(default_source), help="源仓库根（默认 ../Work）")
    parser.add_argument("--target", default=str(default_target), help="目标仓库根（默认当前仓库）")
    parser.add_argument("--state-dir", default=None, help="状态/日志目录（默认 <target>/.tmp/work-cb-sync）")
    parser.add_argument("--interval", type=float, default=0.5, help="轮询间隔秒（默认 0.5）")
    parser.add_argument("--once", action="store_true", help="只同步一轮后退出")
    parser.add_argument("--quiet", action="store_true", help="不向标准输出打印")
    args = parser.parse_args()

    source = Path(args.source).expanduser().resolve()
    target = Path(args.target).expanduser().resolve()
    if source == target:
        print("[error] source 与 target 不能相同", file=sys.stderr)
        return 2
    if not source.is_dir():
        print(f"[error] source 不存在: {source}", file=sys.stderr)
        return 2
    if not target.is_dir():
        print(f"[error] target 不存在: {target}", file=sys.stderr)
        return 2
    state_dir = Path(args.state_dir).expanduser().resolve() if args.state_dir else default_state
    interval = max(0.1, args.interval)

    lock_fh = acquire_lock(state_dir)
    if lock_fh is None:
        print(f"[error] 已有同步实例运行（锁: {state_dir / 'sync.lock'}）", file=sys.stderr)
        return 3

    syncer = Syncer(source, target, state_dir, quiet=args.quiet)
    try:
        if args.once:
            syncer.run_once()
            return 0

        running = True

        def stop(_signum, _frame):
            nonlocal running
            running = False

        signal.signal(signal.SIGTERM, stop)
        signal.signal(signal.SIGINT, stop)
        syncer.log(f"start bidirectional sync {source} <-> {target} (interval={interval}s)")
        syncer.run_once()
        while running:
            time.sleep(interval)
            if not running:
                break
            try:
                syncer.run_once()
            except Exception as exc:
                syncer.log(f"loop error: {exc}")
        syncer.log("stopped")
        return 0
    finally:
        try:
            fcntl.flock(lock_fh.fileno(), fcntl.LOCK_UN)
        except OSError:
            pass
        lock_fh.close()


if __name__ == "__main__":
    sys.exit(main())
