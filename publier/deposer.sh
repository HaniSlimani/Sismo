#!/usr/bin/env bash
# Met le dossier site/ en ligne : une seule version à la fois sur la branche gh-pages, pour que le dépôt reste léger.
set -euo pipefail
dossier=$(mktemp -d)
cp -r site/. "$dossier"
cd "$dossier"
touch .nojekyll
git init -q -b gh-pages
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A
git commit -q -m "$1"
git push -q -f "https://x-access-token:${GH_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" gh-pages
