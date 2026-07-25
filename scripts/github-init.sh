#!/usr/bin/env bash
#
# PetriDish · GitHub repository init.
#
# Run this ONCE from the repo root to create the GitHub repo, set up the
# remote, and push everything. Requires the `gh` CLI (github.com/cli/cli) and
# a logged-in session (`gh auth login`).
#
# Usage:
#   bash scripts/github-init.sh
#
# What it does:
#   1. Creates `petridish` on your GitHub account (public)
#   2. Adds it as `origin` (or updates if already present)
#   3. Ensures .gitignore / LICENSE / README are staged and pushed
#   4. Adds standard topic labels
#   5. Sets the repo description + homepage URL

set -euo pipefail

REPO_NAME="petridish"
REPO_DESC="Pharmacogenomic + autoimmune decision-support infrastructure calibrated to the Indian genome."
REPO_HOMEPAGE="https://bioreason-india.vercel.app"
DEFAULT_BRANCH="main"

# ── Pre-flight ────────────────────────────────────────────────────────────
if ! command -v gh >/dev/null 2>&1; then
    echo "❌ 'gh' CLI not found. Install: https://cli.github.com/"
    exit 1
fi

if ! gh auth status >/dev/null 2>&1; then
    echo "❌ Not logged in to GitHub. Run: gh auth login"
    exit 1
fi

GH_USER=$(gh api user --jq .login)
echo "✓ Logged in as $GH_USER"

# ── Git init if needed ────────────────────────────────────────────────────
if [ ! -d .git ]; then
    git init
    git branch -M "$DEFAULT_BRANCH"
    echo "✓ Initialized git repo"
else
    echo "✓ Git repo already initialized"
fi

# ── Stage the essentials ──────────────────────────────────────────────────
git add \
    README.md \
    LICENSE \
    CONTRIBUTING.md \
    CODE_OF_CONDUCT.md \
    ARCHITECTURE.md \
    .github/ \
    .gitignore \
    api/ \
    src/ \
    requirements.txt \
    package.json \
    package-lock.json \
    tsconfig.json \
    next.config.js \
    scripts/ \
    2>/dev/null || true

# ── Create the remote repo if it doesn't exist ────────────────────────────
if gh repo view "$GH_USER/$REPO_NAME" >/dev/null 2>&1; then
    echo "✓ Repo $GH_USER/$REPO_NAME already exists"
else
    echo "→ Creating $GH_USER/$REPO_NAME on GitHub..."
    gh repo create "$REPO_NAME" \
        --public \
        --description "$REPO_DESC" \
        --homepage "$REPO_HOMEPAGE" \
        --source=. \
        --remote=origin
    echo "✓ Repo created"
fi

# ── Ensure the remote is set ──────────────────────────────────────────────
if ! git remote get-url origin >/dev/null 2>&1; then
    git remote add origin "https://github.com/$GH_USER/$REPO_NAME.git"
    echo "✓ Added origin remote"
fi

# ── First commit if none exists ───────────────────────────────────────────
if ! git rev-parse HEAD >/dev/null 2>&1; then
    git commit -m "Initial commit · PetriDish v1.0"
    echo "✓ Made initial commit"
fi

# ── Push ──────────────────────────────────────────────────────────────────
git push -u origin "$DEFAULT_BRANCH"
echo "✓ Pushed to origin/$DEFAULT_BRANCH"

# ── Topics ────────────────────────────────────────────────────────────────
gh repo edit "$GH_USER/$REPO_NAME" \
    --add-topic "pharmacogenomics" \
    --add-topic "autoimmune" \
    --add-topic "india" \
    --add-topic "hla" \
    --add-topic "cpic" \
    --add-topic "rdkit" \
    --add-topic "neo4j" \
    --add-topic "fastapi" \
    --add-topic "nextjs" \
    --add-topic "clinical-decision-support" \
    --add-topic "precision-medicine" \
    --add-topic "hypothesis-generation" \
    2>/dev/null || true

echo ""
echo "🎉 Done. Repo is live:"
echo "   https://github.com/$GH_USER/$REPO_NAME"
echo ""
echo "Next steps:"
echo "  1. Star it (visibility signal for early contributors)"
echo "  2. Share the URL in the LinkedIn co-founder post"
echo "  3. Tag 3 people who'd realistically star + share"
echo "  4. Watch the traffic: https://github.com/$GH_USER/$REPO_NAME/graphs/traffic"
