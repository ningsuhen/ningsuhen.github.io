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

ok() { echo "ok   $1"; }
bad() { echo "FAIL $1"; fails=$((fails + 1)); }
g() { git -C "$repo" -c user.name=t -c user.email=t@example.invalid -c core.hooksPath=/dev/null "$@"; }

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

# verdict <label> <refused|allowed> <hook function>: a refusal must be the scan's own, not a broken hook.
verdict() {
	if out=$("$3"); then got=allowed; else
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

[ "$fails" -eq 0 ]
