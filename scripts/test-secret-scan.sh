#!/bin/sh
# The secret scan must read files git calls binary (a NUL byte, UTF-16, marked -diff): gitleaks alone does not.
# Runs the real pre-commit and pre-push hooks on tiny throwaway repos under one temp folder; the key is made up.
# Usage: pnpm test:secret-scan   (or sh scripts/test-secret-scan.sh [hooks-dir]). Needs gitleaks. Pushes nothing.
set -u
hooks=$(cd "${1:-$(dirname "$0")/../.githooks}" && pwd) || exit 1
command -v gitleaks >/dev/null 2>&1 || { echo "FAIL gitleaks not installed"; exit 1; }
work=$(mktemp -d) || exit 1
trap 'rm -rf "$work"' EXIT
trap 'exit 1' HUP INT TERM

# Made up, and split so this file holds no key itself.
a=ghp_Ab3dEf6hIj9kLm2nOp
b=5qRs8tUv1wXy4zA7cDqQ
line="token = \"$a$b\""
fails=0
zero=0000000000000000000000000000000000000000

ok() { echo "ok   $1"; }
bad() { echo "FAIL $1"; fails=$((fails + 1)); }
g() { git -C "$repo" -c user.name=t -c user.email=t@t.t -c core.hooksPath=/dev/null "$@"; }

# fixture <name>: a new repo with one empty commit.
fixture() {
	repo="$work/$1"
	git init -q "$repo" && g commit -q --allow-empty -m base && base=$(g rev-parse HEAD)
}

commit_hook() { (cd "$repo" && sh "$hooks/pre-commit" 2>&1); }
push_hook() {
	sha=$(g rev-parse HEAD)
	(cd "$repo" && printf 'refs/heads/t %s refs/heads/t %s\n' "$sha" "$base" | sh "$hooks/pre-push" origin url 2>&1)
}

# verdict <label> <refused|allowed> <hook function> [<arg>]: a refusal must be the scan's own, not a
# broken hook. <arg> is passed to the function (e.g. the remote name for a new-branch push).
verdict() {
	if out=$("$3" "${4:-}"); then got=allowed; else
		case $out in *"possible secret"*) got=refused ;; *) got="broken: $out" ;; esac
	fi
	if [ "$got" = "$2" ]; then ok "$1: $2"; else bad "$1: wanted $2, got $got"; fi
}

# caught <label>: the files in $repo must stop both the commit and the push.
caught() {
	g add -A
	verdict "$1, commit" refused commit_hook
	g commit -q -m add
	verdict "$1, push" refused push_hook
}

fixture nul; printf '%s\n\000\n' "$line" >"$repo/a.txt"; caught "NUL byte"
fixture utf16le; printf '%s\n' "$line" | iconv -f UTF-8 -t UTF-16LE >"$repo/a.txt"; caught "UTF-16"
fixture utf16bom; printf '%s\n' "$line" | iconv -f UTF-8 -t UTF-16 >"$repo/a.txt"; caught "UTF-16 with BOM"
fixture nodiff; printf 'a.txt -diff\n' >"$repo/.gitattributes"; printf '%s\n' "$line" >"$repo/a.txt"; caught "marked -diff"

fixture clean; printf 'GIF89a\000\001\002hello\n' >"$repo/a.bin"; g add -A
verdict "clean binary file, commit" allowed commit_hook
g commit -q -m add
verdict "clean binary file, push" allowed push_hook

fixture removal; printf '%s\n\000\n' "$line" >"$repo/a.txt"; g add -A; g commit -q -m add
printf 'gone\n\000\n' >"$repo/a.txt"; g add -A
verdict "removing a key, commit" allowed commit_hook

# New branch tests: the fixtures below have a real remote (origin, plus other where needed), so the
# pre-push hook reaches its new-branch path, and scan_range is called directly.

# remote_fixture <name>: like fixture, plus a fake default branch and a real origin remote pointing
# at the repo itself, so `git remote get-url origin` succeeds and refs/remotes/origin/master exists.
remote_fixture() {
	fixture "$1"
	g update-ref refs/remotes/origin/master "$base"
	g remote add origin "$repo"
}

# new_branch_push <remote>: push HEAD as a new branch to <remote> (remote_sha all zeros).
new_branch_push() {
	sha=$(g rev-parse HEAD)
	(cd "$repo" && printf 'refs/heads/newbranch %s refs/heads/newbranch %s\n' "$sha" "$zero" | sh "$hooks/pre-push" "$1" url 2>&1)
}

remote_fixture nb_clean; printf 'hello\n' >"$repo/clean.txt"; g add -A; g commit -q -m add
verdict "new branch, clean commit" allowed new_branch_push origin

remote_fixture nb_secret; printf '%s\n\000\n' "$line" >"$repo/secret.txt"; g add -A; g commit -q -m add
verdict "new branch, planted key" refused new_branch_push origin

# The key is already under refs/remotes/origin/master, so pushing to a remote that does not have it
# must still refuse: --remotes=other must not let the key through.
remote_fixture nb_other; printf '%s\n\000\n' "$line" >"$repo/secret.txt"; g add -A; g commit -q -m add
secret_sha=$(g rev-parse HEAD)
g update-ref refs/remotes/origin/master "$secret_sha"
g remote add other "$work/nb_other2"
verdict "key on origin/master, new branch pushed to other" refused new_branch_push other

# scan_range itself, called in a subshell that sources _common.sh.
range() { (cd "$repo" && . "$hooks/_common.sh" && scan_range "$@" 2>/dev/null); }

# A new branch with one commit over origin/master: the range is exactly that commit.
remote_fixture r_one; printf 'one\n' >"$repo/one.txt"; g add -A; g commit -q -m one
one_sha=$(g rev-parse HEAD)
r=$(range --never-empty "$zero" "$one_sha" origin/master)
got=$(g rev-list $r)
if [ "$got" = "$one_sha" ]; then ok "scan_range --never-empty, one commit: exactly that commit"; else bad "scan_range --never-empty, one commit: wanted $one_sha, got $got"; fi

# A new branch adding nothing over origin/master: the range must read all of the branch's history.
remote_fixture r_empty
r=$(range --never-empty "$zero" "$base" origin/master)
got=$(g rev-list $r)
want=$(g rev-list "$base")
if [ "$got" = "$want" ]; then ok "scan_range --never-empty, adds nothing over origin/master: all commits of after"; else bad "scan_range --never-empty, adds nothing over origin/master: wanted $want, got $got"; fi

# Empty before tests: an empty before behaves exactly like an all-zero before.

# Empty before, one commit over origin/master: the range is exactly that commit.
remote_fixture eb_one; printf 'one\n' >"$repo/one.txt"; g add -A; g commit -q -m one
eb_one_sha=$(g rev-parse HEAD)
r=$(range --never-empty "" "$eb_one_sha" origin/master)
got=$(g rev-list $r)
if [ "$got" = "$eb_one_sha" ]; then ok "scan_range --never-empty, empty before, one commit: exactly that commit"; else bad "scan_range --never-empty, empty before, one commit: wanted $eb_one_sha, got $got"; fi

# Empty before, adds nothing over origin/master: the range must read all of the branch's history.
remote_fixture eb_empty
r=$(range --never-empty "" "$base" origin/master)
got=$(g rev-list $r)
want=$(g rev-list "$base")
if [ "$got" = "$want" ]; then ok "scan_range --never-empty, empty before, adds nothing over origin/master: all commits of after"; else bad "scan_range --never-empty, empty before, adds nothing over origin/master: wanted $want, got $got"; fi

# Empty before with a planted key: scan_patch must fail.
remote_fixture eb_secret; printf '%s\n\000\n' "$line" >"$repo/secret.txt"; g add -A; g commit -q -m add
eb_sec_sha=$(g rev-parse HEAD)
if (cd "$repo" && . "$hooks/_common.sh" && scan_patch log --format= --diff-merges=first-parent $(scan_range --never-empty "" "$eb_sec_sha" origin/master)) >/dev/null 2>&1; then
	bad "scan_patch on empty before with a planted key: refused"
else
	ok "scan_patch on empty before with a planted key: refused"
fi

# An ordinary push (before not all zeros): the range is before..after, published ignored.
r=$(range "$base" "$one_sha" --remotes=origin)
if [ "$r" = "$base..$one_sha" ]; then ok "scan_range, ordinary push: before..after"; else bad "scan_range, ordinary push: wanted $base..$one_sha, got $r"; fi

# The scan the CI job runs on a new branch: a planted key must make it fail, a clean branch pass.
remote_fixture r_secret; printf '%s\n\000\n' "$line" >"$repo/secret.txt"; g add -A; g commit -q -m add
sec_sha=$(g rev-parse HEAD)
if (cd "$repo" && . "$hooks/_common.sh" && scan_patch log --format= --diff-merges=first-parent $(scan_range --never-empty "$zero" "$sec_sha" origin/master)) >/dev/null 2>&1; then
	bad "scan_patch on a new branch with a planted key: refused"
else
	ok "scan_patch on a new branch with a planted key: refused"
fi
remote_fixture r_clean2; printf 'hello\n' >"$repo/clean.txt"; g add -A; g commit -q -m add
clean_sha=$(g rev-parse HEAD)
if (cd "$repo" && . "$hooks/_common.sh" && scan_patch log --format= --diff-merges=first-parent $(scan_range --never-empty "$zero" "$clean_sha" origin/master)) >/dev/null 2>&1; then
	ok "scan_patch on a clean new branch: allowed"
else
	bad "scan_patch on a clean new branch: allowed"
fi

[ "$fails" -eq 0 ]
