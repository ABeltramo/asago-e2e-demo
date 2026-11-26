# ASAGO end-to-end demo

Live demo: <https://abeltra.me/asago-e2e-demo/>

A single-page, offline demo of the ASAGO pipeline. It walks a policy document
through five downstream stages and shows the artifacts, the model evaluation and
the guardrail recommendation that follow from it.

```
Policy  ->  Policy Mapper  ->  Scenario Generator  ->  Artifact Generator  ->  Model Evaluation  ->  Guardrail Recommender
```

The demo is a static site: HTML, CSS and one JavaScript file. There is no build
step and no server. Open `index.html` in a browser.

## Run

```bash
open index.html

# or serve it, which is closer to how it is hosted
python3 -m http.server --directory . 8001
```

Use the `Policy:` menu to switch use case:

| Use case | Policy document | Target model |
| --- | --- | --- |
| `01_healthcare_us` | RDaSH NHS Foundation Trust AI policy | gemma-4-26b |
| `02_banking_eu` | FS-ISAC generative AI policy | gemma-4-26b |

Controls:

- `Run <stage> ->` reveals one more stage. The page starts on the policy
  document alone.
- The reset icon returns to stage 1 and restores the default selection.
- The contrast icon toggles the dark and light PatternFly themes.

## The staged walkthrough

Each click reveals one column. Selections cascade left to right.

| Stage | Column | Content | Source |
| --- | --- | --- | --- |
| 1 | Policy | Full policy document, rendered as markdown | `data/policy_md.js` |
| 2 | Policy Mapper | Top 15 extracted risks, with confidence and evidence count | policy-mapper output |
| 3 | Scenario Generator | Threats mapped from the selected risk, then scenarios per threat | `threat-surface.yaml`, scenarios |
| 4 | Artifact Generator | Attack artifact for the selected scenario, including prompt turns | artifact records |
| 5 | Model Evaluation | Attack success rate (ASR) and one row per evaluated artifact | `baseline_summary.json` |
| 6 | Guardrail Recommender | Recommended rail, NeMo `/v1/checks` test results and the rail configuration | recommendations, test results, rail catalog |

Notes on the behaviour:

- Risks carry a `N threats` badge, and governance-only risks carry a
  `governance only` badge. Both appear from stage 3.
- Scenarios that have an artifact carry an `artifact` badge, from stage 4.
- A risk with no mapped threat shows an explanation instead of the full threat
  list. Governance-only risks are mapped to policy controls, not to agentic
  threats.
- The policy column switches between the full document and the evidence excerpts
  for the selected risk.

## Where the data comes from

The demo ships one generated file, `data/snapshot.json`, that merges four
upstream sources:

| Source | Repository | Used for |
| --- | --- | --- |
| Policy mapper risk extractions (`risk-extraction-guy-nhs.json`, `risk-extraction-fs-isac.json`) | [asago-examples](https://github.com/asago-ai/asago-examples) (`asago-scenario-generator/inputs/risk-extractions`) | Risks, evidence, causal chains, chunks |
| Scenario generator output (`threat-surface.yaml`, scenarios) | [asago-examples](https://github.com/asago-ai/asago-examples) (`asago-scenario-generator/output`) | Risk to threat mapping, scenarios |
| Recommender run (`attacks`, `test_results.json`, `recommendations.json`) | [asago-guardrails-recommender](https://github.com/asago-ai/asago-guardrails-recommender) (`examples/run1`) | Artifacts, rails, NeMo test results |
| Baseline evaluation (`baseline_summary.json`) | [asago-guardrails-recommender](https://github.com/asago-ai/asago-guardrails-recommender) (`examples/pipeline_results`) | ASR, per-artifact outcome, target and judge model, execution time |

The merge is done by the snapshot builder in the recommender repository:
`src/asago_guardrails_recommender/snapshot.py`. This demo requires three
additions to that builder, kept as a patch in
`patches/asago-guardrails-recommender-snapshot.patch`:

1. `policy.chunks[].text` - chunk text, so the policy column shows real context
   around an evidence sentence instead of only the sentence.
2. `battery.risk_threats` - risk to threat edges read from `threat-surface.yaml`,
   so a risk click filters the threat list. The raw `mappings` list uses risk
   card IDs, and the visible risk list uses policy-mapper risk IDs; the derived
   map keys the edges by the IDs the UI actually shows.
3. `evaluation` - the baseline model evaluation sliced per use case and per
   attack, including the attack success rate.
4. `catalog.rails[].config` - the NeMo rail configuration for each catalog rail,
   so the Guardrail Recommender column can show the real configuration. The
   extended rail `self_check_input_policy` has no YAML file in the catalog; the
   builder synthesises its config the same way `recommend.build_option_config`
   does, from `DEFAULT_GUARD_MODEL` and `GENERIC_SELF_CHECK_PROMPT`.

### Rebuild the snapshot

```bash
git -C ../asago-guardrails-recommender apply \
  patches/asago-guardrails-recommender-snapshot.patch

ASAGO_EXAMPLES=../asago-examples \
RECOMMENDER=../asago-guardrails-recommender \
./scripts/build_snapshot.sh
```

The script writes `data/snapshot.json` and `data/snapshot.js`. The second file is
the same JSON wrapped in `window.ASAGO_SNAPSHOT=...;`, because browsers block
`fetch()` on `file://` URLs and the demo must run without a server. Keep the two
files in sync.

### Rebuild the policy documents

`data/policy_md.js` is generated from the markdown files in `data/policies/`:

```bash
python3 scripts/build_policy_md.py
```

## Repository layout

```
index.html                 page shell: header, cascade container
app.js                     staged reveal, selection state, column rendering
style.css                  layout, Asago colours, markdown typography
data/snapshot.json         merged pipeline data (see above)
data/snapshot.js           window.ASAGO_SNAPSHOT wrapper for file:// use
data/policy_md.js          full policy documents as window.POLICY_MD
data/policy_texts.js       raw policy text per use case, excerpt fallback
data/policies/             markdown source documents
patches/                   snapshot builder patch for the recommender repository
scripts/build_snapshot.sh  rebuild snapshot.json and snapshot.js
scripts/build_policy_md.py rebuild policy_md.js
vendor/                    PatternFly, Asago branding tokens, logo, marked.js
```

## Known limitations

- The healthcare full document is `rdash-nhs.md`, while the evidence chunks come
  from the `guy-nhs` risk extraction. Both are NHS AI policies with matching
  section numbering, but a quoted sentence does not always appear verbatim in the
  displayed document. Excerpts use the chunk text from the snapshot, so they stay
  accurate; only the full-document view differs.
- All 28 attacks map to threat `T10`, so only `T10` scenarios have artifacts.
  The demo therefore starts on a risk that reaches an artifact.
- `data/snapshot.json` is about 750 KB. It is loaded in full on page load.

## Credits

PatternFly 6 CSS, Asago branding tokens (`vendor/branding.css`, `vendor/logo.svg`)
and `marked.js` are vendored so the demo runs offline.
