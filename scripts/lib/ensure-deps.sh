# Shared helper (sourced by dev-server.sh and sync-dev-next.sh): reinstall dependencies when pnpm-lock.yaml
# changed since the last install done here. Stamp: node_modules/.dev-server-lock-hash. Returns non-zero if the install fails.
ensure_deps() {
	_ed_root=$1
	_ed_stamp="$_ed_root/node_modules/.dev-server-lock-hash"
	_ed_hash=$(shasum -a 256 "$_ed_root/pnpm-lock.yaml" | awk '{print $1}')
	if [ "$(cat "$_ed_stamp" 2>/dev/null)" = "$_ed_hash" ]; then
		return 0
	fi
	echo "deps: pnpm-lock.yaml changed or stamp missing, running pnpm install --frozen-lockfile"
	# launchd gives jobs a bare PATH and pnpm lives under nvm. Load nvm in a subshell: it is not
	# `set -eu` safe, and its changes stay out of the caller.
	(
		set +euf
		cd "$_ed_root" || exit 1
		if ! command -v pnpm >/dev/null 2>&1; then
			_ed_nvm="${NVM_DIR:-$HOME/.nvm}/nvm.sh"
			[ -s "$_ed_nvm" ] && . "$_ed_nvm" >/dev/null 2>&1
		fi
		# No terminal under launchd: pnpm aborts instead of asking before it rebuilds node_modules.
		pnpm install --frozen-lockfile --config.confirmModulesPurge=false
	) || return 1
	mkdir -p "$_ed_root/node_modules"
	printf '%s\n' "$_ed_hash" >"$_ed_stamp"
}
