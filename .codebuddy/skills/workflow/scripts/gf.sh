#!/usr/bin/env bash
# 兼容入口：旧引用 scripts/gf.sh 转发到 scripts/wf.sh（新项目请统一使用 wf.sh）
exec "$(cd "$(dirname "$0")" && pwd)/wf.sh" "$@"
