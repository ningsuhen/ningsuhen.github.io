# Shared helpers, sourced by the hooks.

# Some git wrappers log to stderr; gitleaks treats any git stderr as a failed scan and reports
# "no leaks". Resolve a git that is silent on stderr and put its directory first on PATH.
clean_git_dir() {
	old_ifs=$IFS
	IFS=:
	for dir in $PATH; do
		if [ -x "$dir/git" ] && [ -z "$("$dir/git" rev-parse --git-dir 2>&1 >/dev/null)" ]; then
			IFS=$old_ifs
			printf '%s' "$dir"
			return 0
		fi
	done
	IFS=$old_ifs
	return 1
}

# repo_config: echo "--config <repo>/.gitleaks.toml" when it exists; otherwise gitleaks' default rules apply.
repo_config() {
	cfg="$(git rev-parse --show-toplevel)/.gitleaks.toml"
	[ -f "$cfg" ] && printf -- '--config\n%s\n' "$cfg"
}

# run_gitleaks <args...>: fails closed (non-zero) on findings, scan errors, or a missing gitleaks.
run_gitleaks() {
	gl=$(command -v gitleaks 2>/dev/null || true)
	top=$(git rev-parse --show-toplevel 2>/dev/null || true)
	case "$gl" in
		"") echo "gitleaks not found (brew install gitleaks). Failing closed." >&2; return 1 ;;
		# Never run a scanner that lives inside the checkout (planted via a relative/empty PATH entry).
		"$top"/*) echo "refusing gitleaks found inside the repository ($gl). Failing closed." >&2; return 1 ;;
		/*) ;;
		*) echo "gitleaks resolved to a non-absolute path ($gl). Failing closed." >&2; return 1 ;;
	esac
	if dir=$(clean_git_dir) && [ -n "$dir" ]; then
		out=$(PATH="$dir:$PATH" "$gl" "$@" --no-banner --no-color --redact -v 2>&1)
	else
		# No stderr-clean git: run as-is; a noisy git surfaces as ERR below and fails closed.
		out=$("$gl" "$@" --no-banner --no-color --redact -v 2>&1)
	fi
	rc=$?
	case "$out" in
		*" ERR "*) rc=1; out="$out
scan error (see ERR above) - failing closed." ;;
	esac
	[ "$rc" -ne 0 ] && printf '%s\n' "$out" >&2
	return "$rc"
}

# added_text: reduce a patch on stdin to the text it adds, NUL bytes removed. gitleaks has no UTF-16
# decoder; without the NULs an ASCII key saved as UTF-16 reads as plain text.
added_text() {
	LC_ALL=C tr -d '\000' | LC_ALL=C sed -n 's/^+//p'
}

# scan_range [--never-empty] <before> <after> [<published>...]: the git log revisions a push adds.
# An all-zero <before> creates the branch: all of <after> except what <published> already reaches.
# <published> names commits already out: a ref (the CI job) or --remotes=<name> (pre-push). Ordinary pushes ignore it.
# --never-empty (the CI job): when <before> is all zeros and the range comes up empty, scan all of
# <after>, so a branch that adds nothing over the default branch (or is it) still reads its history.
scan_range() {
	never_empty=
	if [ "$1" = --never-empty ]; then
		never_empty=1
		shift
	fi
	before=$1
	after=$2
	shift 2
	published=$*
	zero=0000000000000000000000000000000000000000

	if [ -n "$before" ] && [ "$before" != "$zero" ]; then
		printf '%s..%s' "$before" "$after"
		return 0
	fi
	if [ -n "$published" ]; then
		if [ -n "$never_empty" ]; then
			# A rev-list error (bad <published>) also yields nothing: fall back to all of <after>.
			if [ -z "$(git rev-list -n 1 "$after" --not $published 2>/dev/null)" ]; then
				printf '%s' "$after"
				return 0
			fi
		fi
		printf '%s --not %s' "$after" "$published"
		return 0
	fi
	printf '%s' "$after"
}

# scan_patch <diff|log> [args...]: scan what that patch adds, with every file shown as text. gitleaks' own
# git mode never sees files git calls binary (a NUL byte, UTF-16, or marked -diff). Fails closed.
# A subshell, so the traps that remove the temp file stay local.
scan_patch() (
	sub=$1; shift
	patch=$(mktemp) || exit 1
	trap 'rm -f "$patch"' EXIT
	trap 'exit 1' HUP INT TERM
	git "$sub" --text --no-ext-diff --no-textconv --no-color -U0 "$@" >"$patch" || exit 1
	added_text <"$patch" | run_gitleaks stdin $(repo_config | tr '\n' ' ')
)

# run_local_hook <hook-name> [args...]: run a pre-existing hook that install-hooks.sh preserved as <name>.local.
run_local_hook() {
	name=$1; shift
	local_hook="$(dirname "$0")/$name.local"
	[ -x "$local_hook" ] || return 0
	"$local_hook" "$@"
}
