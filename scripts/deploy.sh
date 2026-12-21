#!/usr/bin/env bash
# Build the site and publish dist/ to the gh-pages branch (served by GitHub Pages).
set -euo pipefail
cd "$(dirname "$0")/.."
npm test
npm run build
remote=$(git remote get-url origin)
rev=$(git rev-parse --short HEAD)
cd dist
touch .nojekyll
git init -q -b gh-pages
git add -A
git -c user.name="$(git -C .. config user.name)" -c user.email="$(git -C .. config user.email)" commit -q -m "Deploy ${rev}"
git push -q -f "$remote" gh-pages
rm -rf .git
echo "Deployed ${rev} to gh-pages."
