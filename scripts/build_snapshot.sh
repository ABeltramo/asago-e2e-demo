#!/usr/bin/env bash
# Rebuild data/snapshot.json + data/snapshot.js from the ASAGO pipeline outputs.
#
# The builder lives in the asago-guardrails-recommender repository. This demo
# depends on three additions to that builder, kept in
# patches/asago-guardrails-recommender-snapshot.patch:
#
#   1. policy.chunks[].text          - chunk text, used for policy excerpts
#   2. battery.risk_threats          - risk to threat edges from threat-surface.yaml
#   3. evaluation                    - baseline model evaluation per use case and attack
#
# Apply the patch once to the recommender checkout before running this script.
#
# Usage:
#   ASAGO_EXAMPLES=~/repos/asago-examples \
#   RECOMMENDER=~/repos/asago-guardrails-recommender \
#   ./scripts/build_snapshot.sh
#
# Optional:
#   RUN_DIR - recommender run directory with attacks, tests and recommendations
#             (default: <RECOMMENDER>/examples/run1)

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ASAGO_EXAMPLES="${ASAGO_EXAMPLES:-$ROOT/../asago-examples}"
RECOMMENDER="${RECOMMENDER:-$ROOT/../asago-guardrails-recommender}"
RUN_DIR="${RUN_DIR:-$RECOMMENDER/examples/run1}"

PIPELINE_RESULTS="$RECOMMENDER/examples/pipeline_results"
RISK_DIR="$ASAGO_EXAMPLES/asago-scenario-generator/inputs/risk-extractions"
USE_CASES="$ASAGO_EXAMPLES/asago-scenario-generator/inputs/use-cases"

for dir in "$PIPELINE_RESULTS" "$RISK_DIR" "$USE_CASES" "$RUN_DIR"; do
  if [ ! -d "$dir" ]; then
    echo "Missing directory: $dir" >&2
    exit 1
  fi
done

cd "$RECOMMENDER"
uv run python -m asago_guardrails_recommender.snapshot \
  --pipeline-results "$PIPELINE_RESULTS" \
  --use-cases-dir "$USE_CASES" \
  --run-dir "$RUN_DIR" \
  --policy "01_healthcare_us=$RISK_DIR/risk-extraction-guy-nhs.json" \
  --policy "02_banking_eu=$RISK_DIR/risk-extraction-fs-isac.json"

cp "$RECOMMENDER/demo/data/snapshot.json" "$ROOT/data/snapshot.json"

# The demo opens from file://, where fetch() is blocked. Wrap the same JSON into
# a global so index.html can load it with a plain script tag.
python3 - "$ROOT" <<'PY'
import pathlib
import sys

root = pathlib.Path(sys.argv[1])
data = (root / "data" / "snapshot.json").read_text()
(root / "data" / "snapshot.js").write_text("window.ASAGO_SNAPSHOT=" + data + ";")
print(f"Wrote {root / 'data' / 'snapshot.js'}")
PY
