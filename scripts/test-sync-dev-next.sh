#!/bin/sh
# Tests sync-dev-next.sh: it must fast-forward dev/next to origin/master even when untracked tool files
# (.fdignore, .rgignore, .pnpm-store/) sit in the checkout that holds dev/next, and still refuse when a
# tracked file has uncommitted changes. Pure git in a throwaway repo — no network, no real remote.
# Usage: pnpm test:sync   (or sh scripts/test-sync-dev-next.sh)
set -u
top="$(git rev-parse --show-toplevel)"
sync="$top/scripts/sync-dev-next.sh"
fails=0

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cd "$work" || exit 1
# Hermetic: no global hooks or identity (a machine's config would leak into the throwaway repo).
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1

# --- fixture: bare origin, a seed to populate it, then two clones. primary holds dev/next (as the real
# primary checkout does); advancer moves origin/master without touching any tracked file primary has. ---
git init -q --bare origin.git
git init -q seed && cd seed || exit 1
git config user.name t && git config user.email t@t.t
echo base > README.md
git add -A && git commit -q -m A
git branch -M master
git push -q ../origin.git master
cd .. || exit 1
git clone -q --branch master origin.git primary && cd primary || exit 1
git config user.name t && git config user.email t@t.t
git branch dev/next # local-only branch, created where the real primary keeps it
git switch -q dev/next
# The untracked tool files that used to block the sync.
echo x > .fdignore && echo x > .rgignore && mkdir -p .pnpm-store
cd .. || exit 1
git clone -q --branch master origin.git advancer && cd advancer || exit 1
git config user.name t && git config user.email t@t.t
echo feature > feature.txt
git add -A && git commit -q -m B
git push -q ../origin.git master # origin/master is now one commit ahead of dev/next
cd ../primary || exit 1

# --- case 1: untracked tool files must not block the fast-forward ---
sh "$sync" >out1 2>&1
rc=$?
if [ "$rc" -eq 0 ] && [ "$(git rev-list --count dev/next..origin/master)" = 0 ]; then
	echo "ok   fast-forwards dev/next with untracked tool files present"
else
	echo "FAIL untracked files blocked the sync (exit $rc):"
	sed 's/^/    /' out1
	fails=$((fails + 1))
fi

# --- case 2: a tracked change still blocks (the guard is not over-fixed) ---
echo local > README.md # dirty a tracked file in the dev/next checkout
cd ../advancer || exit 1
echo more > more.txt
git add -A && git commit -q -m C
git push -q ../origin.git master
cd ../primary || exit 1
sh "$sync" >out2 2>&1
rc=$?
if [ "$rc" -ne 0 ] && [ "$(git rev-list --count dev/next..origin/master)" != 0 ]; then
	echo "ok   refuses while a tracked file has uncommitted changes"
else
	echo "FAIL tracked change did not block the sync (exit $rc)"
	fails=$((fails + 1))
fi

# --- case 3: with no pnpm on PATH (a launchd job), ensure_deps loads it through nvm ---
cd "$work" || exit 1
mkdir -p nvm/bin dep
printf 'PATH="%s/nvm/bin:$PATH"\n' "$work" >nvm/nvm.sh
# Like the real one without a terminal: fails unless told not to ask before purging node_modules.
printf '#!/bin/sh\ncase "$*" in *confirmModulesPurge=false*) exit 0 ;; esac\nexit 1\n' >nvm/bin/pnpm
chmod +x nvm/bin/pnpm
echo lock >dep/pnpm-lock.yaml
# Same shell options as sync-dev-next.sh, and the bare PATH launchd gives.
deps() {
	env PATH=/usr/bin:/bin NVM_DIR="$1" /bin/sh -c 'set -euf; . "$1"; ensure_deps "$2"' sh "$top/scripts/lib/ensure-deps.sh" "$work/dep"
}
if deps "$work/no-nvm" >out3 2>&1 || [ -e dep/node_modules/.dev-server-lock-hash ]; then
	echo "FAIL reported an install with neither pnpm nor nvm"
	fails=$((fails + 1))
else
	echo "ok   fails, unstamped, with neither pnpm nor nvm"
fi
if deps "$work/nvm" >out4 2>&1 && [ -s dep/node_modules/.dev-server-lock-hash ]; then
	echo "ok   finds pnpm through nvm when PATH has none"
else
	echo "FAIL did not find pnpm through nvm:"
	sed 's/^/    /' out4
	fails=$((fails + 1))
fi

[ "$fails" -eq 0 ]