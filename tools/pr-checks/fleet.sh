#!/usr/bin/env bash
# The same checks on the owner's own pipeline (HarithKavish/ci), which calls this in a fresh machine:
#   fleet.sh tools | project | comment
# Needs PR_ROOT (the checkout, with origin/<base>), PR_OUT (a folder), BASE and HEAD (branch names).
# `comment` writes $PR_OUT/comment.md and fails when something blocks. The pipeline posts it.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
export RUNNER_ENVIRONMENT=self-hosted MISE_DATA_DIR=$PR_OUT/mise PATH=$PR_OUT/bin:$PATH
case ${1:-} in
  tools) bash "$here/mise.sh" "$PR_OUT/bin" ;;
  project) ;;
  comment)
    rm -f "$PR_OUT/comment.md"
    GITHUB_STEP_SUMMARY=$PR_OUT/comment.md exec node "$here/comment.mjs" "$PR_OUT/tools/report.json" "$PR_OUT/project/report.json" --print ;;
  *) echo "tools | project | comment"; exit 2 ;;
esac
exec node "$here/run.mjs" --phase "$1" --root "$PR_ROOT" --base "$BASE" --head "$HEAD" --out "$PR_OUT/$1"
