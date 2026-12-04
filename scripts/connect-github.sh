#!/bin/sh
set -eu
# Run from the repository root after installing GitHub CLI from https://cli.github.com/.
# Creates a PRIVATE repository and pushes the current branch using your own gh login.
command -v gh >/dev/null 2>&1 || { echo 'Install GitHub CLI from https://cli.github.com/ first.' >&2; exit 1; }
gh auth status
if gh repo view bingqian0328/pocket-plan >/dev/null 2>&1; then
  if git remote get-url origin >/dev/null 2>&1; then
    [ "$(git remote get-url origin)" = 'https://github.com/bingqian0328/pocket-plan.git' ] || { echo 'Origin points elsewhere; inspect it before proceeding.' >&2; exit 1; }
  else
    git remote add origin https://github.com/bingqian0328/pocket-plan.git
  fi
  git push -u origin main
else
  gh repo create bingqian0328/pocket-plan --private --source=. --remote=origin --push
fi
