#!/usr/bin/env bash
# PostToolUse (Write|Edit): форматує змінений файл локальним prettier.
# Немає prettier у node_modules (ще не встановлено) — тихо пропускаємо, нічого не ламаємо.
input="$(cat)"
file="$(jq -r '.tool_response.filePath // .tool_input.file_path // empty' <<<"$input")"
[ -n "$file" ] && [ -f "$file" ] || exit 0

root="${CLAUDE_PROJECT_DIR:-$PWD}"
bin="$root/node_modules/.bin/prettier"
[ -x "$bin" ] || exit 0

"$bin" --write --ignore-unknown --log-level warn "$file" >/dev/null 2>&1 || true
exit 0
