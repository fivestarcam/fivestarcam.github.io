#!/usr/bin/env bash
# Owner's rule: nothing in this project (files, commit messages, built apps) may mention AI tools or
# assistants. This script fails (exit 1) and lists every hit when something does.
#
# Usage:
#   tools/check-attribution.sh                     scan tracked files + the last 200 commit messages
#   tools/check-attribution.sh --files-only        scan tracked files only (no commit messages)
#   tools/check-attribution.sh --range A..B        commit messages in a git range instead of the last 200
#   tools/check-attribution.sh --commits-only      commit messages only
#   tools/check-attribution.sh --app <path>        also scan a built app (.app folder, .exe or any binary):
#                                                  printable strings and bundled text resources
# Options combine. Works with bash 3.2 (macOS) and the GitHub Linux/Windows (Git bash) runners.
#
# Forbidden terms (case-insensitive): claude, anthropic, openai, chatgpt, copilot, gpt, llm, "ai assistant",
# "ai-generated", "assistant(s)", "co-authored-by", "generated with/by AI".
#
# Allowlist (legitimate uses, removed from a line before it is matched):
#   * the literal file names CLAUDE.md and the .claude/ folder: the development tool reads instructions
#     from exactly those paths, so they cannot be renamed;
#   * HTTP "User-Agent" headers;
#   * any line containing the marker  attribution-ok  (use sparingly, with a reason next to it).
# Skipped entirely: third_party/, CLAUDE.md, .claude/, and the two attribution scripts.
set -u

FILES=1; COMMITS=1; RANGE=""; APPS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --files-only)   COMMITS=0 ;;
    --commits-only) FILES=0 ;;
    --range)        RANGE="${2:-}"; [ -n "$RANGE" ] || { echo "--range needs A..B" >&2; exit 2; }; shift ;;
    --range=*)      RANGE="${1#--range=}" ;;
    --app)          [ -n "${2:-}" ] || { echo "--app needs a path" >&2; exit 2; }; APPS+=("$2"); shift ;;
    -h|--help)      sed -n '2,22p' "$0"; exit 0 ;;
    *)              echo "unknown option: $1 (see --help)" >&2; exit 2 ;;
  esac
  shift
done

export LC_ALL=C
W='[^[:alnum:]_]'
PATTERN="claude|anthropic|openai|chatgpt|copilot|co-authored-by|generated (with|by) (an? )?(ai|llm)|ai[ -]assistant|ai[ -]generated|(^|$W)(llm|gpt[-0-9.]*)($W|\$)|assistants?"

# Remove allowed tokens from stdin (and drop marked lines, keeping line numbers intact by blanking them).
strip_allowed() { sed -E -e 's/.*attribution-ok.*//' -e 's/CLAUDE\.md//g' -e 's#\.claude/?##g' -e 's/User-Agent//Ig'; }
hits_in_stream() { strip_allowed | grep -n -i -E "$PATTERN"; }

STATUS=0

ROOT=$(cd "$(dirname "$0")/.." && pwd)   # the repo that contains this script
cd "$ROOT" || exit 2

# 1. Tracked files
if [ "$FILES" = 1 ]; then
  echo "== Tracked files"
  n=0
  while IFS= read -r f; do
    case "$f" in third_party/*|CLAUDE.md|.claude/*|tools/check-attribution.sh|tools/install-hooks.sh) continue ;; esac
    [ -f "$f" ] || continue
    grep -Iq . "$f" 2>/dev/null || continue          # skip binary and empty files
    out=$(hits_in_stream < "$f")
    if [ -n "$out" ]; then
      while IFS= read -r l; do
        ln="${l%%:*}"
        echo "  $f:$ln: $(sed -n "${ln}p" "$f" | cut -c1-160)"
        n=$((n+1))
      done <<EOF
$out
EOF
    fi
  done < <(git ls-files)
  if [ "$n" -gt 0 ]; then echo "  -> $n hit(s) in tracked files"; STATUS=1; else echo "  clean"; fi
fi

# 2. Commit messages
if [ "$COMMITS" = 1 ]; then
  if [ -n "$RANGE" ]; then
    SPEC=("$RANGE"); LABEL="$RANGE"
  else
    SPEC=(-200 HEAD); LABEL="last 200 commits on $(git rev-parse --abbrev-ref HEAD 2>/dev/null)"
  fi
  echo "== Commit messages ($LABEL)"
  bad=0; total=0
  # %x02 separates the hash from the message, %x01 ends each commit.
  while IFS= read -r -d $'\001' rec; do
    [ -n "$rec" ] || continue
    total=$((total+1))
    sha="${rec%%$'\002'*}"; sha="${sha//$'\n'/}"; msg="${rec#*$'\002'}"
    out=$(printf '%s\n' "$msg" | hits_in_stream | cut -c1-200)
    if [ -n "$out" ]; then
      bad=$((bad+1))
      subj=$(printf '%s\n' "$msg" | sed -n '1p' | cut -c1-70)
      echo "  ${sha:0:9} \"$subj\""
      printf '%s\n' "$out" | while IFS= read -r l; do echo "      ${l#*:}"; done
    fi
  done < <(git log "${SPEC[@]}" --format='%H%x02%B%x01' 2>/dev/null)
  if [ "$bad" -gt 0 ]; then echo "  -> $bad of $total commit message(s) mention a forbidden term"; STATUS=1; else echo "  clean ($total commits)"; fi
fi

# 3. Built apps
for app in ${APPS[@]+"${APPS[@]}"}; do
  echo "== Built app: $app"
  if [ ! -e "$app" ]; then echo "  not found"; STATUS=1; continue; fi
  n=0
  while IFS= read -r f; do
    out=$( { grep -a -o -E '[[:print:]]{5,}' "$f" 2>/dev/null || true; } | strip_allowed | grep -i -E "$PATTERN" | sort -u | head -20 | cut -c1-160)
    if [ -n "$out" ]; then
      echo "  ${f#"$app"/}"
      printf '%s\n' "$out" | sed 's/^/      /'
      n=$((n+1))
    fi
  done < <(if [ -d "$app" ]; then find "$app" -type f; else echo "$app"; fi)
  if [ "$n" -gt 0 ]; then echo "  -> forbidden terms in $n file(s) of the built app"; STATUS=1; else echo "  clean"; fi
done

if [ "$STATUS" = 0 ]; then
  echo "check-attribution: OK"
else
  echo "check-attribution: FAILED (reword or remove the hits above; never add an AI attribution)"
fi
exit $STATUS
