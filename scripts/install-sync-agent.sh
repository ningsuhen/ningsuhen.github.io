#!/bin/sh
# Installs the dev/next sync LaunchAgent (com.ningsuhen.github-io.sync): a periodic job that runs
# scripts/sync-dev-next.sh from the primary checkout, so a merge that lands on master reaches the local
# dev preview without a manual pnpm sync. The plist is generated here (this machine's paths) into
# the user's LaunchAgents folder; the repo itself holds no machine paths.
# Usage: sh scripts/install-sync-agent.sh [interval-seconds]   (default 900 = 15 min)
set -eu
# The primary checkout (first worktree), not the worktree this runs from: the agent must point at a
# stable path, and dev/next lives in the primary checkout.
repo="$(git worktree list --porcelain | awk '/^worktree /{print substr($0, 10); exit}')"
[ -n "$repo" ] || { echo "install-sync-agent: could not find the repository (run from a checkout)" >&2; exit 1; }
label=com.ningsuhen.github-io.sync
dir="$HOME/Library/LaunchAgents"
plist="$dir/$label.plist"
interval="${1:-900}"

mkdir -p "$dir" "$HOME/Library/Logs"
launchctl unload "$plist" 2>/dev/null || true # a first install has nothing to unload
cat >"$plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>$label</string>
    <key>ProgramArguments</key>
    <array>
        <string>/bin/sh</string>
        <string>$repo/scripts/sync-dev-next.sh</string>
    </array>
    <key>WorkingDirectory</key>
    <string>$repo</string>
    <key>StartInterval</key>
    <integer>$interval</integer>
    <key>StandardOutPath</key>
    <string>$HOME/Library/Logs/$label.log</string>
    <key>StandardErrorPath</key>
    <string>$HOME/Library/Logs/$label.log</string>
</dict>
</plist>
EOF
plutil -lint "$plist" >/dev/null || { echo "install-sync-agent: generated plist failed lint" >&2; exit 1; }
launchctl load "$plist"
echo "installed $label (every ${interval}s): runs $repo/scripts/sync-dev-next.sh"