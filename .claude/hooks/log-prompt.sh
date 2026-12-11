#!/usr/bin/env bash
# UserPromptSubmit: дописує промпт автора в docs/agent-sessions/<гілка>.md.
# Окремий файл на гілку — щоб worktree-и не конфліктували.
# Блоки, які IDE додає автоматично (виділення, відкритий файл, browser_instruction), і службові
# сповіщення фонових задач (task-notification) вирізаються.
set -euo pipefail

input="$(cat)"
cwd="$(jq -r '.cwd // empty' <<<"$input")"
[ -n "$cwd" ] || cwd="${CLAUDE_PROJECT_DIR:-$PWD}"
cd "$cwd"

root="$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo detached)"
safe_branch="$(printf '%s' "$branch" | tr '/ ' '--')"

prompt="$(jq -r '.prompt // empty' <<<"$input" \
  | perl -0pe 's{<system-reminder>(?:(?!</system-reminder>).)*?<task-notification>.*?</system-reminder>\s*}{}gs;
                 s{<task-notification>.*?</task-notification>\s*}{}gs;
                 s{<(ide_selection|ide_opened_file|browser_instruction)>.*?</\1>\s*}{}gs')"
# Порожній після чистки промпт (лише контекст IDE) не пишемо.
[ -n "$(printf '%s' "$prompt" | tr -d '[:space:]')" ] || exit 0

session="$(jq -r '.session_id // "unknown"' <<<"$input" | cut -c1-8)"
dir="$root/docs/agent-sessions"
file="$dir/$safe_branch.md"
mkdir -p "$dir"
[ -f "$file" ] || printf '# Промпти автора — гілка `%s`\n\nЗаписується автоматично хуком UserPromptSubmit.\n' "$branch" >"$file"

{
  printf '\n### %s · сесія %s\n\n' "$(date '+%Y-%m-%d %H:%M')" "$session"
  printf '%s\n' "$prompt"
} >>"$file"
