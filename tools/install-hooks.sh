#!/usr/bin/env bash
# Installs the commit-msg hook that removes AI attribution lines from commit messages:
#   Co-Authored-By: <AI tool> ...   and   "Generated with <AI tool>" lines.
# It warns when it strips something. Hooks are not versioned, so run this once per clone:
#   tools/install-hooks.sh
# Worktrees share the main repo's hooks directory (git rev-parse --git-common-dir), so one install covers all.
set -eu
ROOT=$(cd "$(dirname "$0")/.." && pwd)   # the repo that contains this script
cd "$ROOT"
COMMON=$(git rev-parse --git-common-dir)
case "$COMMON" in /*) ;; *) COMMON="$ROOT/$COMMON" ;; esac
HOOKS=$(git config --get core.hooksPath || true)
[ -n "$HOOKS" ] || HOOKS="$COMMON/hooks"
case "$HOOKS" in /*) ;; *) HOOKS="$ROOT/$HOOKS" ;; esac
mkdir -p "$HOOKS"
HOOK="$HOOKS/commit-msg"
if [ -f "$HOOK" ] && ! grep -q 'attribution-hook' "$HOOK"; then
  cp "$HOOK" "$HOOK.bak"
  echo "Existing commit-msg hook saved as $HOOK.bak (not chained)."
fi
cat > "$HOOK" <<'HOOK_EOF'
#!/bin/sh
# attribution-hook: strip AI attribution lines from the commit message (installed by tools/install-hooks.sh)
f="$1"
[ -f "$f" ] || exit 0
tmp="$f.attr.$$"
# Lines removed: Co-Authored-By naming an AI tool, and "Generated with ..." lines naming one.
grep -v -i -E '^[[:space:]]*co-authored-by:.*(claude|anthropic|openai|chatgpt|copilot|gpt|gemini|assistant|noreply@anthropic)|^[[:space:]]*(.{0,4})?generated (with|by).*(claude|anthropic|openai|chatgpt|copilot|llm|[[:space:]]ai([[:space:]]|$))' "$f" > "$tmp" || true
if ! cmp -s "$f" "$tmp"; then
  # trim trailing blank lines left behind
  sed -e :a -e '/^[[:space:]]*$/{$d;N;ba' -e '}' "$tmp" > "$tmp.2" && mv "$tmp.2" "$tmp"
  cat "$tmp" > "$f"
  echo "commit-msg: removed AI attribution line(s) from the commit message (owner's rule: no AI attribution)." >&2
fi
rm -f "$tmp" "$tmp.2"
exit 0
HOOK_EOF
chmod +x "$HOOK"
echo "Installed commit-msg hook: $HOOK"
