#!/bin/sh
# Tests merge-pr.sh's red-PR guard (K-1): with a stubbed gh reporting a failing required check, the
# script must refuse (non-zero exit, naming the red check) and never invoke `gh pr merge`. The stub
# logs every call, so "without merging" is proven by the log, not assumed. The stub directory is the
# only place gh exists on the reduced PATH, so the real gh can never answer. Throwaway tree only —
# no API, no real PR. Usage: pnpm test:merge-pr   (or sh scripts/test-merge-pr.sh)
set -u
top="$(git rev-parse --show-toplevel)"
fails=0

tmp="$top/.tmp/merge-pr-stub-$$"
rm -rf "$tmp"
mkdir -p "$tmp/bin"
trap 'rm -rf "$tmp"' EXIT

# Stub gh: logs every call; `pr checks` reports check=fail gitleaks=pass (a red PR); any `pr merge`
# call is logged and exits 9, so a regression cannot pass silently.
cat > "$tmp/bin/gh" <<'STUB'
#!/bin/sh
echo "gh $*" >> "$GH_STUB_LOG"
case "$1 $2" in
	"pr checks") printf 'check\tfail\ngitleaks\tpass\n' ;;
	"pr view") echo "0000000000000000000000000000000000000000" ;;
	"pr merge") echo "stub: merge attempted" >&2; exit 9 ;;
	*) exit 0 ;;
esac
STUB
chmod +x "$tmp/bin/gh"
export GH_STUB_LOG="$tmp/gh.log"
: > "$GH_STUB_LOG"

# The stub must be the only gh on the PATH merge-pr.sh sees.
resolved="$(PATH="$tmp/bin:/usr/bin:/bin" command -v gh)"
if [ "$resolved" = "$tmp/bin/gh" ]; then echo "ok   stub gh is the only gh on PATH"; else echo "FAIL stub gh not resolved: $resolved"; fails=$((fails + 1)); fi

# Run merge-pr.sh against the stub with a red PR.
out="$(PATH="$tmp/bin:/usr/bin:/bin" sh "$top/scripts/merge-pr.sh" 42 2>&1)"
status=$?

# 1. The script must refuse: non-zero exit.
if [ "$status" -ne 0 ]; then echo "ok   refused a red PR (exit $status)"; else echo "FAIL exited 0 on a red PR"; fails=$((fails + 1)); fi

# 2. The refusal must say why: a required check is red.
case "$out" in
	*"a required check is red"*) echo "ok   refusal names the red check" ;;
	*) echo "FAIL refusal did not name the red check: $out"; fails=$((fails + 1)) ;;
esac

# 3. The stub must have been used at all (guards against a silent PATH miss).
if [ -s "$GH_STUB_LOG" ]; then echo "ok   stub gh was invoked"; else echo "FAIL stub gh never invoked"; fails=$((fails + 1)); fi

# 4. Without merging: the stub log must contain no `pr merge` call.
if grep -q "pr merge" "$GH_STUB_LOG"; then echo "FAIL gh pr merge was invoked"; fails=$((fails + 1)); else echo "ok   gh pr merge never invoked"; fi

[ "$fails" -eq 0 ]