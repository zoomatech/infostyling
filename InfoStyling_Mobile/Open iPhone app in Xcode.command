#!/bin/bash
# InfoStyling phone app (iPhone): prepares the app and opens it in Xcode. Double-click this file in Finder.
# Needs: Xcode (from the Mac App Store) and Homebrew (https://brew.sh). Installs Node if it is missing.
cd "$(dirname "$0")" || exit 1
echo "== InfoStyling phone app: preparing the iPhone project =="
if ! command -v brew >/dev/null 2>&1; then for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do [ -x "$b" ] && eval "$("$b" shellenv)"; done; fi
need_node=1
if command -v node >/dev/null 2>&1; then major=$(node -p 'process.versions.node.split(".")[0]'); [ "$major" -ge 24 ] && need_node=0; fi
if [ $need_node = 1 ]; then
  if ! command -v brew >/dev/null 2>&1; then echo "Homebrew is missing. Install it from https://brew.sh, then double-click this file again."; read -r -p "Press Return to close."; exit 1; fi
  echo "Installing Node (needed once)…"; brew install node || brew upgrade node
fi
if ! xcode-select -p >/dev/null 2>&1 || [ ! -d "$(xcode-select -p)/Platforms/iPhoneOS.platform" ]; then echo "Xcode is missing or not selected. Install Xcode from the Mac App Store, open it once, then double-click this file again."; read -r -p "Press Return to close."; exit 1; fi
npm ci --no-audit --no-fund || { echo "npm install failed."; read -r -p "Press Return to close."; exit 1; }
node tools/bundle.js && npx cap sync ios || { echo "Preparing the iPhone project failed."; read -r -p "Press Return to close."; exit 1; }
open ios/App/App.xcodeproj
echo "Done. Xcode is opening the InfoStyling app. Follow the iPhone steps in README.md."
