#!/bin/bash
# Double-click on a Mac: installs what is missing, starts Reel Maker and opens the browser.
cd "$(dirname "$0")/app" || { echo "The app folder is missing. Keep this file next to the app folder."; exit 1; }
finish() { echo; read -n 1 -s -r -p "Press any key to close this window."; echo; exit 1; }
find_brew() { for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do [ -x "$b" ] && eval "$("$b" shellenv)" && return 0; done; return 1; }
node_ok() { command -v node >/dev/null && node -e 'process.exit(parseInt(process.versions.node) >= 22 ? 0 : 1)'; }
OLDPATH="$PATH"; find_brew && PATH="$OLDPATH:$PATH"

need=(); extra=()
node_ok || need+=(node)
command -v ffmpeg >/dev/null || need+=(ffmpeg)
command -v llama-server >/dev/null || extra+=(llama.cpp)
command -v whisper-cli >/dev/null || extra+=(whisper-cpp)

if [ $((${#need[@]} + ${#extra[@]})) -gt 0 ]; then
  echo "Reel Maker needs these free tools: ${need[*]} ${extra[*]}"
  echo
  echo "BEFORE YOU CONTINUE"
  echo " - Free disk space: about 6 GB (including 3 GB of AI models, downloaded when you first use AI mode)"
  echo " - Memory: 16 GB recommended for AI mode"
  echo " - Browser: Chrome or Edge"
  command -v brew >/dev/null || echo " - Homebrew will be installed too, and will ask for your Mac password"
  echo
  read -r -p "Install them now? This can take several minutes. [Y/n] " yes
  case "$yes" in [nN]*) finish ;; esac
  if ! command -v brew >/dev/null; then
    echo; echo "Installing Homebrew first (the free Mac installer from brew.sh). It will ask for your Mac password."
    script="$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" && /bin/bash -c "$script"
    find_brew || { echo "Homebrew was not installed. Check your internet connection and try again."; finish; }
  fi
  for t in "${need[@]}"; do brew install "$t" || { echo "Could not install $t."; finish; }; done
  for t in "${extra[@]}"; do brew install "$t" || echo "Could not install $t. Custom mode still works; AI mode may not."; done
  hash -r
  node_ok || PATH="$(brew --prefix)/bin:$PATH"
  node_ok || { echo "Node.js 22 or newer is still missing. Install it from https://nodejs.org, then try again."; finish; }
fi

echo; echo "Starting Reel Maker. Keep this window open while you use it; close it to stop."
OPEN_BROWSER=1 node server.js || finish
