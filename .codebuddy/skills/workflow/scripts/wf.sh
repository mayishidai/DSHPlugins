#!/usr/bin/env bash
# wf.sh —— workflow 痕迹目录（.workflow/）辅助脚本（可用可不用；不可用时按 trace-spec.md 手工创建）
# 用法:
#   wf.sh init   <项目根> [skill目录]   初始化 .workflow/（复制模板使项目自包含；非 git 项目跳过提交要求）
#   wf.sh new    <项目根> <slug>        创建新 FLOW 目录骨架（FLOW-001-<slug>）并给出 INDEX 行
#   wf.sh quick  <项目根> <slug>        创建快速通道记录 .workflow/quick/QUICK-001-<slug>/fast.md
#   wf.sh study  <项目根> <slug>        创建研究拆解单元 STUDY 目录骨架（STUDY-001-<slug>，study 支线）
#   wf.sh find   <项目根> <ID或关键词>  在 .workflow/ 与 git 历史中检索
#   wf.sh index  <项目根>               校验 INDEX 与实际 FLOW/STUDY 目录一致性
#   wf.sh audit  <项目根>               痕迹完整性审计（收口 FLOW 的 retro/timeline 缺失 + 提交策略扫描）
#   wf.sh doctor <项目根>               自检：.workflow 结构 / 模板对齐 / 配置 / 守卫脚本（可配合 /workflow:doctor）
set -euo pipefail

usage() { awk 'NR>1 && /^#/ { sub(/^# ?/, ""); print; next } NR>1 { exit }' "$0"; }

resolve_root() {  # $1=项目根；输出绝对路径，消除「从哪个 cwd 调用」的差异
  [ -d "$1" ] || { echo "!! 项目根不存在: $1" >&2; exit 1; }
  (cd "$1" && pwd)
}

skill_dir() {  # $1=可选显式目录；否则取脚本上级 skill 根
  if [ -n "${1:-}" ]; then (cd "$1" && pwd); else (cd "$(dirname "$0")/.." && pwd); fi
}

gitignore_check() {  # $1=项目根；.gitignore 若吃掉 .workflow/ 则打印补丁行（只提示，不改文件）
  local root="$1" hit inner
  command -v git >/dev/null 2>&1 || return 0
  [ -d "$root/.git" ] || return 0
  hit="$(git -C "$root" check-ignore -v .workflow/CONFIG.md 2>/dev/null || true)"
  [ -n "$hit" ] || return 0
  inner="$(git -C "$root" check-ignore -v .workflow/.templates/task-board.md 2>/dev/null || true)"
  echo
  echo "!! 警告: .gitignore 会忽略痕迹目录 —— git add 会直接报错，痕迹进不了仓库"
  echo "   命中规则: $hit"
  if [ -n "$inner" ]; then echo "   内层同样被忽略: $inner"; fi
  echo "   请在 $root/.gitignore 末尾追加这两行（第二行必需，否则 .templates/ 仍被吃掉）:"
  echo "     !.workflow/"
  echo "     !.workflow/**"
  return 0
}

ws_scaffold() {  # $1=项目根 $2=WS目录名
  local root="$1" ws="$2" d="$1/.workflow/$2"
  mkdir -p "$d"/{tasks,decisions,05-qa,changes,delivery,art-assets}
  local p t out
  for p in "intake:00-intake.md" "design-doc:01-design.md" "task-board:02-task-board.md" \
           "art-design:03-art-design.md" "integration-log:04-integration-log.md" \
           "retrospective:06-retrospective.md" "status:STATUS.md" "decision-log:decision-log.md"; do
    t="${p%%:*}"; out="${p##*:}"
    [ -f "$root/.workflow/.templates/$t.md" ] && cp "$root/.workflow/.templates/$t.md" "$d/$out"
  done
  [ -f "$root/.workflow/.templates/delivery-ledger.json" ] && cp "$root/.workflow/.templates/delivery-ledger.json" "$d/delivery/delivery-ledger.json"
  local today; today="$(date '+%Y-%m-%d')"
  for f in "$d/STATUS.md" "$d/decision-log.md"; do
    [ -f "$f" ] || continue
    sed -i.bak "s/^flow: FLOW-001-<slug>/flow: $ws/; s/^created: yyyy-mm-dd/created: $today/; s/^updated: yyyy-mm-dd/updated: $today/" "$f" 2>/dev/null || true
    rm -f "$f.bak"
  done
  sed -i.bak "s/\"flow\": \"FLOW-001-<slug>\"/\"flow\": \"$ws\"/; s/\"updated\": \"yyyy-mm-dd\"/\"updated\": \"$today\"/" "$d/delivery/delivery-ledger.json" 2>/dev/null || true
  rm -f "$d/delivery/delivery-ledger.json.bak"
  chmod 644 "$d"/*.md "$d"/delivery/*.json 2>/dev/null || true
  printf '# timeline —— %s\n\n## %s | 主控\n- [%s] 创建工作流\n' \
    "$ws" "$(date '+%Y-%m-%d %H:%M')" "$ws" > "$d/timeline.md"
}

st_scaffold() {  # $1=项目根 $2=ST目录名（study 支线骨架）
  local root="$1" st="$2" d="$1/.workflow/$2"
  mkdir -p "$d/01-analysis"
  local pair t out
  for pair in "study-sources:00-sources.md" "study-comparison:02-comparison.md" "study-essence:03-essence.md"; do
    t="${pair%%:*}"; out="${pair##*:}"
    [ -f "$root/.workflow/.templates/$t.md" ] && cp "$root/.workflow/.templates/$t.md" "$d/$out"
  done
  chmod 644 "$d"/*.md 2>/dev/null || true
  printf '# timeline —— %s\n\n## %s | 主控\n- [%s] 创建研究拆解单元\n' \
    "$st" "$(date '+%Y-%m-%d %H:%M')" "$st" > "$d/timeline.md"
}

quick_scaffold() {  # $1=项目根 $2=quick ID（QUICK-001-slug）
  local root="$1" id="$2"
  local dir today
  today="$(date '+%Y-%m-%d')"
  dir="$root/.workflow/quick/$id"
  [ -e "$dir" ] && { echo "!! $dir 已存在"; exit 1; }
  mkdir -p "$dir"
  if [ -f "$root/.workflow/.templates/fast.md" ]; then
    cp "$root/.workflow/.templates/fast.md" "$dir/fast.md"
    sed -i.bak "s/^id: QUICK-###/id: $id/; s/^slug: QUICK-001-<slug>/slug: $id/; s/^created: yyyy-mm-dd/created: $today/; s/^updated: yyyy-mm-dd/updated: $today/" "$dir/fast.md" 2>/dev/null || true
    rm -f "$dir/fast.md.bak"
    chmod 644 "$dir/fast.md"
  fi
  echo "OK 创建 quick 记录 $dir/fast.md"
}

find_ws_dir() {  # $1=项目根 $2=ws 名；输出实际目录（活跃或 archive）或空
  local root="$1" ws="$2" d
  if [ -d "$root/.workflow/$ws" ]; then echo "$root/.workflow/$ws"; return 0; fi
  d="$(find "$root/.workflow/archive" -maxdepth 2 -type d -name "$ws" 2>/dev/null | head -1 || true)"
  [ -n "$d" ] && echo "$d"
  return 0
}

next_seq() {  # $1=项目根 $2=前缀（FLOW/STUDY/QUICK/ASSESS）；输出下一个三位编号
  local root="$1" prefix="$2" max
  max="$({
    [ -f "$root/.workflow/INDEX.md" ] && grep -oE "${prefix}-[0-9]+" "$root/.workflow/INDEX.md" || true
    find "$root/.workflow" -maxdepth 4 -name "${prefix}-*" -print 2>/dev/null | sed -E 's#.*/##' || true
  } | grep -oE "${prefix}-[0-9]+" | sed -E "s/^${prefix}-//" | sort -n | tail -1 || true)"
  [ -n "${max:-}" ] || max=0
  printf '%03d' $((10#$max + 1))
}

commit_policy() {  # $1=项目根；输出来自 CONFIG 的 commit_policy（默认 card-prefixed）
  local cfg="$1/.workflow/CONFIG.md"
  local v=""
  if [ -f "$cfg" ]; then
    v="$(grep -E '^[-*]?[[:space:]]*commit_policy[[:space:]]*:' "$cfg" | head -1 | sed -E 's/^[-*]?[[:space:]]*commit_policy[[:space:]]*:[[:space:]]*//' | tr -d '\r' | awk '{print $1}' || true)"
  fi
  echo "${v:-card-prefixed}"
}

case "${1:-}" in
  init)
    root="$(resolve_root "${2:?用法: wf.sh init <项目根> [skill目录]}")"
    skill="$(skill_dir "${3:-}")"
    [ -e "$root/.workflow" ] && { echo "!! $root/.workflow 已存在"; exit 1; }
    if [ ! -d "$root/.git" ]; then
      echo "!! 提示: $root 不是 git 仓库 —— 将生成 .workflow 骨架，但跳过提交/提交策略检查"
    fi
    mkdir -p "$root/.workflow/.templates"
    cp "$skill"/references/templates/* "$root/.workflow/.templates/"
    chmod 644 "$root/.workflow/.templates"/*
    cat > "$root/.workflow/CONFIG.md" <<'EOF'
# workflow 项目配置
- workflow_version: 2.0.0
- engine: <项目类型/引擎与版本，如 Node.js 20 / Unity 2022.3 LTS>
- code_dirs: <代码目录，逗号分隔>
- art_dirs: <美术/界面目录，逗号分隔；无则写「无」>
- branch_strategy: feat/FLOW-001-<slug> -> main(PR)
- gates_manual: G1, G5
- art_spec: <美术/界面规范链接或简述；无则写「无」>
- lesson_float_to_skill: 需人工确认
- test_command: <项目默认验证命令>
- autotest_command: <自动验收命令，可与 test_command 相同>
- commit_policy: card-prefixed        # card-prefixed | auto
- temp_dir: .tmp
- digest_path: <项目名>Flow.md
EOF
    printf '# 工作流总索引（仅主控维护）\n\n| FLOW | 名称 | 类型 | 状态 | 分支 | 主要代码目录 | 创建 | 最近更新 |\n|---|---|---|---|---|---|---|---|\n\n## 研究拆解（STUDY，study 支线）\n\n| STUDY | 名称 | 状态 | 参考数 | 产出 ESSENCE 条目 | 创建 | 最近更新 |\n|---|---|---|---|---|---|---|\n' > "$root/.workflow/INDEX.md"
    printf '# 项目级经验库（通用经验经 retro/lesson 上浮到 skill）\n\n格式同 skill 的 references/knowledge/lessons.md，编号续接 skill 全局 LESSON-### 或使用 P-###。\n' > "$root/.workflow/LESSONS.md"
    printf '# 借鉴库（ESSENCE）——外部参考精华的唯一正式落点\n\n条目由 study 指令提炼入库（编号 ESSENCE-### 全局唯一递增，永不复用）；\n设计引用条目须过「借鉴与对齐」两步校准：风格翻译 + 规范对齐（LESSON-022），禁止整段照抄。\nstatus 是唯一允许原地更新的字段（new → adopted(FLOW-xxx) / rejected(理由)）。\n\n## 条目格式\n\n```\n## ESSENCE-### | 一句话标题\n- 日期 / 来源：STUDY-xxx SOURCE-## / 状态：new | adopted(FLOW-xxx) | rejected(理由)\n- **是什么**：外部做法的客观机制描述\n- **可借鉴点**：提炼出的做法/模式（是做法，不是形容词）\n- **适用条件**：什么场景适用\n- **对齐要求**：接入本项目前必须做的风格翻译点 + 规范校准点（LESSON-022）\n- **对齐记录**：adopted 时填——引用它的 FLOW 与设计文档「借鉴与对齐」节链接\n```\n\n## 索引\n\n| ESSENCE-### | 一句话 | 来源 | 状态 | 落地 |\n|---|---|---|---|---|\n' > "$root/.workflow/ESSENCE.md"
    echo "OK 已初始化 $root/.workflow（含 .templates 自包含模板）"
    gitignore_check "$root"
    ;;

  new)
    root="$(resolve_root "${2:?用法: wf.sh new <项目根> <slug>}")"
    slug="${3:?用法: wf.sh new <项目根> <slug>}"
    [ -d "$root/.workflow" ] || { echo "!! 先执行 init"; exit 1; }
    seq="$(next_seq "$root" FLOW)"
    ws="FLOW-${seq}-${slug}"
    [ -e "$root/.workflow/$ws" ] && { echo "!! $ws 已存在"; exit 1; }
    ws_scaffold "$root" "$ws"
    echo "OK 创建 $ws"
    echo ">> 请在 .workflow/INDEX.md 追加一行：| $ws | <名称> | feature | intake | feat/$ws | | $(date '+%Y-%m-%d') | $(date '+%Y-%m-%d') |"
    echo ">> 建议分支: git checkout -b feat/$ws（遵循项目 commit_policy）"
    ;;

  quick)
    root="$(resolve_root "${2:?用法: wf.sh quick <项目根> <slug>}")"
    slug="${3:?用法: wf.sh quick <项目根> <slug>}"
    [ -d "$root/.workflow" ] || { echo "!! 先执行 init"; exit 1; }
    seq="$(next_seq "$root" QUICK)"
    quick_id="QUICK-${seq}-${slug}"
    quick_scaffold "$root" "$quick_id"
    ;;

  study)
    root="$(resolve_root "${2:?用法: wf.sh study <项目根> <slug>}")"
    slug="${3:?用法: wf.sh study <项目根> <slug>}"
    [ -d "$root/.workflow" ] || { echo "!! 先执行 init"; exit 1; }
    seq="$(next_seq "$root" STUDY)"
    st="STUDY-${seq}-${slug}"
    [ -e "$root/.workflow/$st" ] && { echo "!! $st 已存在"; exit 1; }
    st_scaffold "$root" "$st"
    echo "OK 创建 $st"
    echo ">> 请在 .workflow/INDEX.md 的「研究拆解（STUDY）」表追加一行："
    echo ">> | $st | <名称> | open | 0 | — | $(date '+%Y-%m-%d') | $(date '+%Y-%m-%d') |"
    echo ">> 提炼条目写入 .workflow/ESSENCE.md（ESSENCE-### 取全库最大 +1）"
    ;;

  find)
    root="$(resolve_root "${2:?用法: wf.sh find <项目根> <ID或关键词>}")"
    kw="${3:?用法: wf.sh find <项目根> <ID或关键词>}"
    echo "== .workflow/ 痕迹 =="
    grep -rn --color=never "$kw" "$root/.workflow" || echo "(无)"
    echo "== git 提交 =="
    git -C "$root" log --oneline --all --grep="$kw" 2>/dev/null || echo "(无/非git)"
    ;;

  index)
    root="$(resolve_root "${2:?用法: wf.sh index <项目根>}")"
    echo "== 目录中存在但 INDEX 未登记 =="
    for d in "$root"/.workflow/FLOW-*/ "$root"/.workflow/STUDY-*/; do
      [ -d "$d" ] || continue
      ws=$(basename "$d")
      grep -q "$ws" "$root/.workflow/INDEX.md" || echo "未登记: $ws"
    done
    echo "== INDEX 登记但目录缺失 =="
    for ws in $(grep -oE '(FLOW|STUDY)-[0-9]{3,}-[a-z0-9-]+' "$root/.workflow/INDEX.md" | sort -u || true); do
      if [ ! -d "$root/.workflow/$ws" ] && [ -z "$(find_ws_dir "$root" "$ws")" ]; then
        echo "缺目录: $ws"
      fi
    done
    ;;

  audit)
    root="$(resolve_root "${2:?用法: wf.sh audit <项目根>}")"
    idx="$root/.workflow/INDEX.md"
    [ -f "$idx" ] || { echo "!! 未找到 $idx（先执行 init）"; exit 1; }
    bad=0
    echo "== 收口完整性（INDEX 状态列以 done/closed/cancelled 开头的 FLOW）=="
    for ws in $(grep -oE 'FLOW-[0-9]{3,}-[a-z0-9-]+' "$idx" | sort -u); do
      line=$(grep -F "| $ws " "$idx" | head -1)
      [ -n "$line" ] || continue
      status=$(printf '%s' "$line" | awk -F'|' '{gsub(/^[ \t]+|[ \t]+$/, "", $4); print $4}')
      case "$status" in
        done*|closed*|cancelled*)
          wd="$(find_ws_dir "$root" "$ws" || true)"
          if [ -z "$wd" ]; then
            echo "缺目录: $ws"
            bad=$((bad+1))
          else
            [ -f "$wd/06-retrospective.md" ] || { echo "缺 06-retrospective.md: $ws"; bad=$((bad+1)); }
            [ -f "$wd/timeline.md" ] || { echo "缺 timeline.md: $ws"; bad=$((bad+1)); }
          fi
          ;;
      esac
    done
    policy="$(commit_policy "$root")"
    echo "== 无卡提交扫描（commit_policy=$policy）=="
    if [ "$policy" = "auto" ]; then
      echo "(跳过：项目使用自动提交策略 auto，不要求 [FLOW-001-<slug>][TASK-###] 前缀；任务卡记录变更文件即可)"
    elif [ ! -d "$root/.git" ]; then
      echo "(跳过：非 git 仓库)"
    elif command -v git >/dev/null 2>&1; then
      n=$(git -C "$root" log --oneline -200 --format='%h %s' 2>/dev/null \
          | grep -vE '^[0-9a-f]+ (\[|Merge |Revert )' || true)
      if [ -n "$n" ]; then
        printf '%s\n' "$n"
        bad=$((bad + $(printf '%s\n' "$n" | wc -l)))
      else
        echo "(无)"
      fi
    fi
    if [ "$bad" -eq 0 ]; then
      echo "OK 痕迹完整性通过"
    else
      echo "!! 发现 $bad 处缺口（按追溯登记范式补卡，见 trace-spec §4 机器防线段）"
      exit 2
    fi
    ;;

  doctor)
    root="${2:?用法: wf.sh doctor <项目根> [skill目录] [--fix]}"
    root="$(resolve_root "$root")"
    skill=""
    fix=0
    for arg in "${@:3}"; do
      case "$arg" in
        --fix) fix=1 ;;
        --*) echo "!! 未知参数: $arg" >&2; exit 1 ;;
        *) skill="$arg" ;;
      esac
    done
    skill="$(skill_dir "$skill")"
    if [ ! -d "$root/.workflow" ] && [ "$fix" -eq 1 ]; then
      echo ">> --fix: 未发现 .workflow，执行安全初始化"
      bash "$skill/scripts/wf.sh" init "$root" "$skill" || true
    fi
    bad=0
    fixed=0
    ok() { echo "  [OK]   $*"; }
    warn() { echo "  [warn] $*"; }
    fail() { echo "  [FAIL] $*"; bad=$((bad+1)); }
    echo "== workflow doctor: $root =="
    for f in CONFIG.md INDEX.md LESSONS.md ESSENCE.md; do
      [ -f "$root/.workflow/$f" ] && ok ".workflow/$f" || fail "缺 .workflow/$f"
    done
    [ -f "$skill/config.yaml" ] && ok "skill config.yaml" || warn "缺 skill config.yaml"
    if [ -d "$skill/references/templates" ]; then
      if [ ! -d "$root/.workflow/.templates" ] && [ "$fix" -eq 1 ]; then
        mkdir -p "$root/.workflow/.templates"; fixed=$((fixed+1))
      fi
      for t in "$skill"/references/templates/*; do
        [ -f "$t" ] || continue
        b="$(basename "$t")"
        if [ ! -f "$root/.workflow/.templates/$b" ]; then
          if [ "$fix" -eq 1 ] && [ -d "$root/.workflow/.templates" ]; then
            cp "$t" "$root/.workflow/.templates/$b" && chmod 644 "$root/.workflow/.templates/$b"
            echo "  [fixed] 补齐模板 .workflow/.templates/$b"; fixed=$((fixed+1))
          else
            fail "缺模板 .workflow/.templates/$b"
          fi
        elif ! cmp -s "$t" "$root/.workflow/.templates/$b"; then
          if [ "$fix" -eq 1 ]; then
            cp "$t" "$root/.workflow/.templates/$b" && chmod 644 "$root/.workflow/.templates/$b"
            echo "  [fixed] 同步模板 .workflow/.templates/$b"; fixed=$((fixed+1))
          else
            warn "模板已漂移 .workflow/.templates/$b"
          fi
        fi
      done
    fi
    if [ -x "$skill/scripts/wf.sh" ]; then ok "wf.sh 可执行"; else
      if [ "$fix" -eq 1 ]; then chmod +x "$skill/scripts/wf.sh" && echo "  [fixed] chmod +x scripts/wf.sh"; fixed=$((fixed+1)); else fail "scripts/wf.sh 不可执行"; fi
    fi
    if [ -f "$skill/scripts/gf.sh" ]; then
      if [ -x "$skill/scripts/gf.sh" ]; then ok "gf.sh 兼容入口存在"; else
        if [ "$fix" -eq 1 ]; then chmod +x "$skill/scripts/gf.sh" && echo "  [fixed] chmod +x scripts/gf.sh"; fixed=$((fixed+1)); else fail "scripts/gf.sh 不可执行"; fi
      fi
    else
      warn "缺 scripts/gf.sh 兼容入口"
    fi
    if [ -f "$skill/scripts/check-workflow.mjs" ] && command -v node >/dev/null 2>&1; then
      if node "$skill/scripts/check-workflow.mjs" --project "$root"; then
        ok "check-workflow.mjs 通过"
      else
        fail "check-workflow.mjs 失败"
      fi
    else
      warn "未执行 check-workflow.mjs（缺 node 或脚本）"
    fi
    if [ "$fixed" -gt 0 ]; then echo ">> --fix 共修复 $fixed 项（未修改业务代码/已有内容）"; fi
    if [ "$bad" -eq 0 ]; then echo "OK doctor 通过（警告请按需处理）"; else echo "!! doctor 发现 $bad 项失败"; exit 2; fi
    ;;

  *) usage; exit 1 ;;
esac
