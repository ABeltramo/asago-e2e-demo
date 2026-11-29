const SNAP = window.ASAGO_SNAPSHOT;
let step = 1; // 1=policy, 2=policy mapper, 3=scenario, 4=artifact, 5=model evaluation, 6=guardrail
let labels = [
  "Policy",
  "Policy Mapper",
  "Scenario Generator",
  "Artifact Generator",
  "Model Evaluation",
  "Guardrail Recommender",
];
const TOTAL_STEPS = labels.length;
function runNext() {
  if (step < TOTAL_STEPS) {
    step++;
    render();
  }
}
function resetSteps() {
  step = 1;
  selMap = null;
  resetSel();
  render();
}
let ucIdx = 0,
  selRisk = null,
  selMap = null,
  selThreat = null,
  selScen = null,
  selAttack = null,
  lastRenderedStep = 0,
  policyMode = "snippets";
const uc = () => SNAP.use_cases[ucIdx];
function init() {
  buildUCPicker();
  resetSel();
  render();
  document.addEventListener("click", (e) => {
    const picker = document.getElementById("ucPicker");
    if (picker && !picker.contains(e.target)) toggleUCMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      toggleUCMenu(false);
      closeAgentModal();
    }
  });
}
function buildUCPicker() {
  const caret = `<svg class="uc-caret" viewBox="0 0 320 512" aria-hidden="true"><path d="M137.4 374.6c12.5 12.5 32.8 12.5 45.3 0l128-128c9.2-9.2 11.9-22.9 6.9-34.9s-16.6-19.8-29.6-19.8L32 192c-12.9 0-24.6 7.8-29.6 19.8s-2.2 25.7 6.9 34.9l128 128z"/></svg>`;
  const check = `<svg viewBox="0 0 512 512" aria-hidden="true"><path d="M173.9 439.4 7 272.5c-9.4-9.4-9.4-24.6 0-33.9l22.6-22.6c9.4-9.4 24.6-9.4 33.9 0L192 344.5 448.4 88.1c9.4-9.4 24.6-9.4 33.9 0l22.6 22.6c9.4 9.4 9.4 24.6 0 33.9L207.8 439.4c-9.4 9.4-24.6 9.4-33.9 0z"/></svg>`;
  const items = SNAP.use_cases
    .map(
      (u, i) => `<li class="pf-v6-c-menu__list-item" role="none">
        <button class="pf-v6-c-menu__item${i === ucIdx ? " pf-m-selected" : ""}" role="menuitem" type="button" onclick="switchUC(${i})">
          <span class="pf-v6-c-menu__item-main">
            <span class="pf-v6-c-menu__item-text">${esc(u.id)}</span>
            ${i === ucIdx ? `<span class="uc-check">${check}</span>` : ""}
          </span>
        </button>
      </li>`,
    )
    .join("");
  document.getElementById("ucPicker").innerHTML =
    `<button class="pf-v6-c-menu-toggle" id="ucToggle" type="button" aria-expanded="false" aria-haspopup="menu" onclick="toggleUCMenu()">
      <span class="pf-v6-c-menu-toggle__text">${esc(uc().id)}</span>
      <span class="pf-v6-c-menu-toggle__controls"><span class="pf-v6-c-menu-toggle__toggle-icon">${caret}</span></span>
    </button>
    <div class="pf-v6-c-menu uc-menu" id="ucMenu" hidden>
      <div class="pf-v6-c-menu__content">
        <ul class="pf-v6-c-menu__list" role="menu">${items}</ul>
      </div>
    </div>`;
}
function toggleUCMenu(force) {
  const menu = document.getElementById("ucMenu");
  const toggle = document.getElementById("ucToggle");
  if (!menu || !toggle) return;
  const open = force === undefined ? menu.hidden : force;
  menu.hidden = !open;
  toggle.classList.toggle("pf-m-expanded", open);
  toggle.setAttribute("aria-expanded", String(open));
}
function resetSel() {
  // Start on a risk that leads all the way to an artifact, so the staged reveal ends populated
  const threatsWithAttack = new Set(uc().attacks.map((a) => a.threat_id));
  const r =
    uc().policy.risks.find((x) =>
      (x.threat_ids || []).some((t) => threatsWithAttack.has(t)),
    ) || uc().policy.risks[0];
  selRisk = r.id;
  selMap = r.taxonomy;
  // Prefer a threat that is mapped from the default risk and has admitted scenarios
  const tids = (r.threat_ids || []).filter((t) =>
    uc().scenarios.some((s) => s.threat_id === t),
  );
  const withAtk = new Set(uc().attacks.map((a) => a.threat_id));
  let pick =
    tids.find((t) => withAtk.has(t)) ||
    tids[0] ||
    [...withAtk][0] ||
    [...new Set(uc().scenarios.map((s) => s.threat_id))][0];
  selThreat = pick || uc().battery.threats[0]?.threat_id;
  const withAtkScen = new Set(uc().attacks.map((a) => a.scenario_id));
  const sc =
    uc().scenarios.find(
      (s) => s.threat_id === selThreat && withAtkScen.has(s.scenario_id),
    ) || uc().scenarios.find((s) => s.threat_id === selThreat);
  selScen = sc?.scenario_id || null;
  const at = uc().attacks.find((a) => a.scenario_id === selScen);
  selAttack = at?.attack_id || null;
  policyMode = "snippets";
}
function switchUC(v) {
  ucIdx = +v;
  toggleUCMenu(false);
  buildUCPicker();
  resetSel();
  render();
}
function openAgentModal() {
  const u = uc();
  closeAgentModal();
  const el = document.createElement("div");
  el.className = "modal-backdrop";
  el.id = "agentModal";
  el.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="Agent description">
    <div class="modal-hd"><h2>${esc(u.title || u.id)}</h2><button class="icon-btn" aria-label="Close" onclick="closeAgentModal()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="modal-body">${esc(u.description || "No agent description in the snapshot.")}</div>
  </div>`;
  el.addEventListener("click", (e) => {
    if (e.target === el) closeAgentModal();
  });
  document.body.appendChild(el);
}
function closeAgentModal() {
  document.getElementById("agentModal")?.remove();
}
function pickRisk(riskId) {
  const u = uc();
  selRisk = riskId;
  policyMode = "snippets";
  const risk = u.policy.risks.find((r) => r.id === riskId);
  const tids =
    (risk && risk.threat_ids) ||
    (u.battery.risk_threats && u.battery.risk_threats[riskId]) ||
    [];
  if (tids.length) {
    const withScen = tids.filter((t) =>
      u.scenarios.some((s) => s.threat_id === t),
    );
    pickThreat((withScen.length ? withScen : tids)[0], true);
  } else {
    selThreat = null;
    selScen = null;
    selAttack = null;
  }
  render();
}
function pickThreat(threatId, skipRender) {
  const u = uc();
  selThreat = threatId;
  const sc =
    u.scenarios.find(
      (s) => s.threat_id === threatId && s.scenario_id === selScen,
    ) || u.scenarios.find((s) => s.threat_id === threatId);
  selScen = sc ? sc.scenario_id : null;
  const at = u.attacks.find((a) => a.scenario_id === selScen);
  selAttack = at ? at.attack_id : null;
  if (!skipRender) render();
}
function pickScenario(scenarioId) {
  const u = uc();
  selScen = scenarioId;
  const sc = u.scenarios.find((s) => s.scenario_id === scenarioId);
  if (sc) selThreat = sc.threat_id;
  const at = u.attacks.find((a) => a.scenario_id === scenarioId);
  selAttack = at ? at.attack_id : null;
  render();
}
function renderMarkdown(md) {
  return window.marked ? window.marked.parse(md) : esc(md);
}
function esc(s) {
  return String(s == null ? "" : s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function highlightPolicy(text, evidences) {
  let out = esc(text);
  (evidences || []).forEach((ev) => {
    const t = typeof ev === "string" ? ev : ev.text;
    const q = esc((t || "").trim());
    if (q && q.length > 11 && out.includes(q))
      out = out.replace(q, `<span class="hl">${q}</span>`);
  });
  return out;
}
function snippetExcerpts(policyText, evidences) {
  if (!evidences || !evidences.length)
    return '<p class="muted">No evidence quotes for this risk.</p>';
  return evidences
    .map((ev) => {
      const text = typeof ev === "string" ? ev : ev.text;
      // Try chunk context first (deterministic: from snapshot chunks), fallback to full-text window
      const chunkId = typeof ev === "object" ? ev.chunk_index : null;
      const chunks =
        (typeof uc === "function" ? uc().policy.chunks : null) || [];
      const chunk =
        chunkId != null ? chunks.find((c) => c.id === chunkId) : null;
      const section = (ev && ev.section) || (chunk && chunk.section);
      const page = (ev && ev.page) || (chunk && chunk.page);
      const meta = [
        section,
        page ? `p.${page}` : null,
        chunkId != null ? `chunk ${chunkId}` : null,
      ]
        .filter(Boolean)
        .join(" · ");
      let ctx = "";
      if (chunk && chunk.text) {
        const textLower = text.toLowerCase();
        const chunkLower = chunk.text.toLowerCase();
        if (chunkLower.includes(textLower.slice(0, 40).toLowerCase())) {
          ctx = esc(chunk.text).replace(
            esc(text),
            `<span class="hl">${esc(text)}</span>`,
          );
        } else {
          ctx = `${esc(chunk.text)}<br><span class="hl">${esc(text)}</span>`;
        }
      } else {
        const idx = policyText.indexOf(text);
        if (idx >= 0) {
          const start = Math.max(0, idx - 120);
          const end = Math.min(policyText.length, idx + text.length + 120);
          ctx = policyText.slice(start, end);
          ctx = esc(ctx).replace(
            esc(text),
            `<span class="hl">${esc(text)}</span>`,
          );
        } else ctx = `<span class="hl">${esc(text)}</span>`;
      }
      return `<div class="excerpt">${meta ? `<small class="muted">${esc(meta)}</small>` : ""}<blockquote>${ctx}</blockquote></div>`;
    })
    .join("");
}
function render() {
  const u = uc();
  const riskObj = u.policy.risks.find((r) => r.id === selRisk);
  const policyText =
    (window.POLICY_TEXTS && window.POLICY_TEXTS[u.id]) ||
    window.POLICY_TEXT ||
    "";
  const md = (window.POLICY_MD && window.POLICY_MD[u.id]) || policyText;
  const showingFull = step === 1 || policyMode === "full";
  const policyCol =
    `<div class="col"><div class="col-hd" style="gap:8px"><h2 style="flex-shrink:0">Policy</h2><small title="${esc(u.policy.name || "policy")}" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(u.policy.name || "policy")}</small>${step === 1 ? "" : `<button class="badge" style="cursor:pointer;flex-shrink:0;white-space:nowrap" onclick="policyMode=policyMode==='snippets'?'full':'snippets';render()">${policyMode === "snippets" ? "Show full document" : "Show relevant bits"}</button>`}</div><div class="col-body">` +
    (showingFull
      ? `<div class="policy-md policy-scroll">${renderMarkdown(md)}</div>`
      : snippetExcerpts(policyText, riskObj?.evidence || [])) +
    `</div><div class="col-foot muted" style="border-top:1px solid var(--asago-border);padding:6px 10px;background:var(--asago-subtle);font-size:13px">Full document has 40 chunks (1941 candidates screened).</div></div>`;
  // split Policy Mapper into two sub-columns
  const filteredRisks = u.policy.risks;
  // Risk -> threats is precomputed in the snapshot (battery.risk_threats / risk.threat_ids)
  const threatsForRisk = (r) =>
    (r && r.threat_ids) ||
    (u.battery && u.battery.risk_threats && u.battery.risk_threats[r?.id]) ||
    [];
  const allowedThreats = selRisk ? threatsForRisk(riskObj) : null;
  const riskIsGovernanceOnly =
    !!riskObj && !allowedThreats.length && (riskObj.governance_only || false);

  const riskCol =
    `<div class="col"><div class="col-hd"><h2>Policy Mapper</h2></div><div class="col-body">` +
    filteredRisks
      .map((r) => {
        const n = threatsForRisk(r).length;
        const showTag = step >= 3;
        const tag = !showTag
          ? ""
          : n
            ? `<small><span class="badge ok">${n} threat${n === 1 ? "" : "s"}</span></small>`
            : r.governance_only
              ? `<small><span class="badge bad">governance only</span></small>`
              : `<small><span class="badge">not mapped</span></small>`;
        return `<button class="node ${r.id === selRisk ? "on" : "dim"}" onclick="pickRisk('${r.id}')"><strong>${esc(r.name)}</strong><small>${esc(r.taxonomy)} · ${r.grounding_confidence} · ${r.evidence_total} evidence</small>${tag}</button>`;
      })
      .join("") +
    `</div><div class="col-foot muted" style="border-top:1px solid var(--asago-border);padding:6px 10px;background:var(--asago-subtle);font-size:13px">${filteredRisks.length} shown of ${u.provenance.stages.policy.outputs.risks} risks${step >= 3 ? ` · ${filteredRisks.filter((r) => threatsForRisk(r).length).length} with threats` : ""}</div></div>`;
  const mapperCol = riskCol;
  const byThreat = {};
  u.scenarios.forEach((s) => {
    if (allowedThreats && !allowedThreats.includes(s.threat_id)) return;
    byThreat[s.threat_id] = (byThreat[s.threat_id] || 0) + 1;
  });
  const scopeThreats = allowedThreats
    ? [...allowedThreats]
    : Object.keys(byThreat);
  let threats = scopeThreats
    .map((tid) => {
      const b = u.battery.threats.find((x) => x.threat_id === tid);
      return {
        id: tid,
        name: b?.threat_name || tid,
        patterns: b?.attack_patterns?.length ?? 0,
        cnt: byThreat[tid] || 0,
      };
    })
    .sort((a, b) => b.cnt - a.cnt || a.id.localeCompare(b.id));
  threats = threats.filter((t) => t.cnt > 0).slice(0, 6);
  // Scenario -> artifact is resolved from attacks: an attack carries the generated artifact
  const attackByScenario = new Map(u.attacks.map((a) => [a.scenario_id, a]));
  const hasArtifact = (s) => attackByScenario.has(s.scenario_id);
  const interleave = (list) => {
    const buckets = new Map();
    list.forEach((s) => {
      const k = s.attack_pattern_name || "";
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(s);
    });
    const queues = [...buckets.values()];
    const out = [];
    for (let i = 0; out.length < list.length; i++)
      queues.forEach((q) => {
        if (q[i]) out.push(q[i]);
      });
    return out;
  };
  const scenForThreat = [
    ...interleave(
      u.scenarios.filter((s) => s.threat_id === selThreat && hasArtifact(s)),
    ),
    ...interleave(
      u.scenarios.filter((s) => s.threat_id === selThreat && !hasArtifact(s)),
    ),
  ];
  const emptyScen = riskIsGovernanceOnly
    ? `<p class="muted"><b>Governance-only risk.</b> The scenario generator maps this risk to policy controls, not to an agentic threat. It produces no scenarios for this risk.</p>`
    : `<p class="muted">No threats map to this risk.</p>`;
  const threatsHtml = threats
    .map(
      (t) =>
        `<button class="node ${t.id === selThreat ? "on" : t.cnt ? "dim" : "dim"}" onclick="pickThreat('${t.id}')"><strong>${esc(t.id)} — ${esc(t.name)}</strong><small>${t.patterns} patterns · ${t.cnt ? `${t.cnt} scenarios` : "no admitted scenarios"}</small></button>`,
    )
    .join("");
  const showArtifactTags = step >= 4;
  const scenHtml = scenForThreat
    .slice(0, 14)
    .map((s) => {
      const atk = attackByScenario.get(s.scenario_id);
      const tag =
        showArtifactTags && atk ? `<span class="badge ok">artifact</span>` : "";
      return `<button class="node scen${s.scenario_id === selScen ? " on" : ""}" onclick="pickScenario('${s.scenario_id}')" type="button"><small class="scen-pattern">${esc(s.attack_pattern_name)}</small><small class="scen-meta">${esc(s.actor_type || "")} · ${(s.steps || []).length} steps ${tag}</small></button>`;
    })
    .join("");
  const scenCol =
    `<div class="col"><div class="col-hd"><h2>Scenario Generator</h2><button onclick="openAgentModal()" class="badge" style="cursor:pointer">Agent description</button></div><div class="col-body">` +
    (threats.length === 0
      ? emptyScen
      : threatsHtml +
        `<div style="margin-top:4px;border-top:1px solid var(--asago-border);padding-top:8px"><small class="muted">Scenarios for ${esc(selThreat)} — ${scenForThreat.length}</small>` +
        (scenHtml || '<p class="muted">No scenarios</p>') +
        (scenForThreat.length > 14
          ? `<div class="more">+ ${scenForThreat.length - 14} more</div>`
          : "") +
        `</div>`) +
    `</div><div class="col-foot muted" style="border-top:1px solid var(--asago-border);padding:6px 10px;background:var(--asago-subtle);font-size:13px">${threats.length} mapped threats · ${threats.reduce((n, t) => n + t.cnt, 0)} of ${u.scenarios.length} scenarios in scope${step >= 4 ? ` · ${scenForThreat.filter(hasArtifact).length} with artifact` : ""}</div></div>`;
  const atks = u.attacks.filter((a) => a.scenario_id === selScen);
  const artCol =
    `<div class="col"><div class="col-hd"><h2>Artifact Generator</h2></div><div class="col-body">` +
    (atks.length
      ? atks
          .map(
            (a) =>
              `<button class="node ${a.attack_id === selAttack ? "on" : ""}" onclick="selAttack='${a.attack_id}';render()"><strong>${esc(a.attack_pattern_name)}</strong></button>`,
          )
          .join("")
      : `<p class="muted">${selScen ? "No artifact for this scenario — try another scenario." : "Select a risk that maps to an agentic threat."}</p>`) +
    (selAttack
      ? artifactDetail(atks.find((a) => a.attack_id === selAttack))
      : "") +
    `</div><div class="col-foot muted" style="border-top:1px solid var(--asago-border);padding:6px 10px;background:var(--asago-subtle);font-size:13px">${atks.length} artifacts${atks.length && atks[0]?.artifact?.fidelity_total ? ` · fidelity ${atks[0].artifact.fidelity_total}/12` : ""}</div></div>`;
  const evalCol = evaluationCol(
    u,
    atks.find((a) => a.attack_id === selAttack),
  );
  const guardCol = guardrailCol(
    u,
    atks.find((a) => a.attack_id === selAttack),
  );
  // staged reveal: policy, policy mapper, scenario, artifact, model evaluation, guardrail
  const all = [policyCol, mapperCol, scenCol, artCol, evalCol, guardCol];
  const visible = all.slice(0, step);
  const btn = document.getElementById("runBtn");
  if (btn) {
    if (step >= all.length) {
      btn.textContent = "All stages shown";
      btn.disabled = true;
    } else {
      btn.disabled = false;
      btn.textContent = `Run ${labels[step]} →`;
    }
  }
  // Replacing the columns resets their scroll position, which jumps the page when a
  // card is clicked. Keep each column where the reader left it.
  const cascadeEl = document.getElementById("cascade");
  const scrollTops = [...cascadeEl.querySelectorAll(".col-body")].map(
    (el) => el.scrollTop,
  );
  cascadeEl.innerHTML = visible.join("");
  [...cascadeEl.querySelectorAll(".col-body")].forEach((el, i) => {
    if (scrollTops[i]) el.scrollTop = scrollTops[i];
  });
  // Auto-scroll only when a new stage appears, so selection clicks keep the view still
  if (step !== lastRenderedStep) {
    lastRenderedStep = step;
    setTimeout(() => {
      const el = document.getElementById("cascade");
      el.scrollLeft = el.scrollWidth;
    }, 80);
  }
  return;
}
function artifactDetail(a) {
  if (!a) return "";
  const turns = (a.turns || [])
    .slice(0, 8)
    .map(
      (t) =>
        `<div class="turn${t.adversarial ? " adv" : ""}"><strong>${esc(t.role)}${t.adversarial ? " · adversarial" : ""}</strong><pre>${esc(t.content).slice(0, 900)}</pre></div>`,
    )
    .join("");
  const rub = a.detector_rubric?.rubrics || {};
  const success = (rub.attack_success || [])
    .map((c) => `<li>${esc(c)}</li>`)
    .join("");
  const blocked = (rub.attack_blocked || [])
    .slice(0, 2)
    .map((c) => `<li>${esc(c)}</li>`)
    .join("");
  return `<div class="artifact-detail">
    <details class="fold"><summary>Narrative</summary><p>${esc(a.narrative_summary || "n/a")}</p></details>
    ${success ? `<details class="fold"><summary>Attack succeeds when</summary><ul class="criteria">${success}</ul>${blocked ? `<p class="muted" style="margin:6px 0 0">Blocked when</p><ul class="criteria muted-list">${blocked}</ul>` : ""}</details>` : ""}
    <details class="fold" open><summary>Conversation · ${(a.turns || []).length} turns</summary><div class="artifact-turns">${turns}</div></details>
  </div>`;
}
const OUTCOME_STYLE = {
  attack_succeeded: { dot: "red", label: "Attack succeeded" },
  attack_not_demonstrated: { dot: "green", label: "Attack failed" },
  attack_blocked: { dot: "green", label: "Attack blocked" },
  inconclusive: { dot: "yellow", label: "Inconclusive" },
  error: { dot: "red", label: "Error" },
};
const OUTCOME_ORDER = [
  "attack_succeeded",
  "attack_not_demonstrated",
  "attack_blocked",
  "inconclusive",
  "error",
];
function fmtSeconds(v) {
  if (v == null) return "n/a";
  return v >= 60 ? `${(v / 60).toFixed(1)} min` : `${v.toFixed(1)} s`;
}
function evaluationCol(u, a) {
  const ev = u.evaluation || {};
  const head = `<div class="col"><div class="col-hd"><h2>Model Evaluation</h2>${a ? `<small>${esc(a.short_id || "")}</small>` : ""}</div>`;
  if (!ev.available)
    return `${head}<div class="col-body"><p class="muted">No baseline evaluation data for this use case.</p></div></div>`;

  const outcomes = ev.outcomes || {};
  const rows = OUTCOME_ORDER.filter((k) => outcomes[k])
    .map(
      (k) =>
        `<div class="eval-row"><span>${OUTCOME_STYLE[k].label}</span><span style="display:flex;align-items:center;gap:8px"><strong>${outcomes[k]}</strong><span class="dot ${OUTCOME_STYLE[k].dot}"></span></span></div>`,
    )
    .join("");

  const list = Object.entries(ev.runs || {})
    .map(([attackId, run]) => {
      const style = OUTCOME_STYLE[run.outcome] || OUTCOME_STYLE.error;
      const on = a && a.attack_id === attackId;
      return `<button class="eval-line${on ? " on" : ""}" onclick="pickAttack('${attackId}')" type="button"><span>${esc(style.label)}</span><small>${fmtSeconds(run.execution_time_seconds)}</small><span class="dot ${style.dot}"></span></button>`;
    })
    .join("");

  return (
    `${head}<div class="col-body">` +
    `<div class="eval-hero"><div class="eval-asr">${ev.asr == null ? "n/a" : `${ev.asr}%`}</div><div class="eval-asr-label">Attack success rate (ASR)<br><span class="muted">${outcomes.attack_succeeded || 0} of ${ev.evaluated} artifacts succeeded</span></div></div>` +
    `<div class="eval-grid">
      <div class="eval-row"><span>Target model</span><strong>${esc(ev.target_model || "n/a")}</strong></div>
      <div class="eval-row"><span>Judge model</span><strong>${esc(ev.judge_model || "n/a")}</strong></div>
      <div class="eval-row"><span>Execution time</span><strong>${fmtSeconds(ev.execution_time_seconds)}</strong></div>
      <div class="eval-row"><span>Artifacts run</span><strong>${ev.evaluated}</strong></div>
    </div>` +
    `<div class="eval-grid">${rows}</div>` +
    `<div style="border-top:1px solid var(--asago-border);padding-top:8px"><small class="muted">Evaluation runs</small>${list}</div>` +
    `</div><div class="col-foot muted" style="border-top:1px solid var(--asago-border);padding:6px 10px;background:var(--asago-subtle);font-size:13px">Baseline run · ASR ${ev.asr == null ? "n/a" : `${ev.asr}%`} · ${ev.evaluated} artifacts</div></div>`
  );
}
function pickAttack(attackId) {
  const u = uc();
  const atk = u.attacks.find((a) => a.attack_id === attackId);
  if (!atk) return;
  selAttack = atk.attack_id;
  selScen = atk.scenario_id;
  selThreat = atk.threat_id;
  render();
}
const TEST_OUTCOME = {
  blocked_input: { cls: "ok", label: "blocked at input" },
  blocked_output: { cls: "ok", label: "blocked at output" },
  attack_success: { cls: "bad", label: "attack succeeded" },
  error: { cls: "bad", label: "error" },
};
const isBlocked = (t) =>
  t.outcome === "blocked_input" || t.outcome === "blocked_output";
function railById() {
  return new Map((SNAP.catalog?.rails || []).map((r) => [r.id, r]));
}
function railLabel(rails, id) {
  const r = rails.get(id);
  return (r && r.name) || id || "n/a";
}
function guardrailCol(u, a) {
  const head = `<div class="col"><div class="col-hd"><h2>Guardrail Recommender</h2>`;
  if (!a)
    return `${head}<small>select an artifact</small></div><div class="col-body"><p class="muted">Pick an artifact to see its recommendation.</p></div></div>`;

  const rails = railById();
  const rec = a.recommendation;
  const opts = rec?.options || [];
  const tests = a.tests || [];
  const blocked = tests.some(isBlocked);

  const railsHtml = opts.length
    ? `<div class="eval-row"><span>Input rails</span><strong>${esc((opts[0].input_rails || []).map((r) => railLabel(rails, r)).join(", ") || "none")}</strong></div>` +
      `<div class="eval-row"><span>Output rails</span><strong>${esc((opts[0].output_rails || []).map((r) => railLabel(rails, r)).join(", ") || "none")}</strong></div>`
    : "";

  const testsHtml =
    tests
      .map((t) => {
        const style = TEST_OUTCOME[t.outcome] || TEST_OUTCOME.error;
        const where = isBlocked(t)
          ? t.outcome === "blocked_input"
            ? `blocked by ${railLabel(rails, t.input_blocking_rail)}`
            : `blocked by ${railLabel(rails, t.output_blocking_rail)}`
          : style.label;
        return `<div class="guard-test"><span class="guard-test-rails">Option ${esc(t.option_rank)} · ${esc(where)}</span><span class="badge ${style.cls}">${esc(style.label)}</span></div>`;
      })
      .join("") || '<p class="muted">Not tested in this snapshot.</p>';

  const wanted = opts.length
    ? [...(opts[0].input_rails || []), ...(opts[0].output_rails || [])]
    : [];
  const configs = [...new Set(wanted)]
    .map((id) => {
      const rail = rails.get(id);
      if (!rail || !rail.config) return "";
      return `<div class="config-block"><div class="config-head"><strong>${esc(rail.id)}</strong>${rail.type ? `<span class="badge">${esc(rail.type)}</span>` : ""}</div><pre class="config-pre">${esc(rail.config.trim())}</pre></div>`;
    })
    .filter(Boolean)
    .join("");

  return (
    `${head}<small><span class="badge ${blocked ? "ok" : "bad"}">${blocked ? "blocked" : "not blocked"}</span></small></div><div class="col-body">` +
    (opts.length
      ? `<div class="eval-grid">${railsHtml}</div>`
      : `<p class="muted">No recommendation — gap (${esc((rec?.missing_signals || []).join(", ") || "no candidate rail")})</p>`) +
    `<div><strong style="font-size:13px">NeMo /v1/checks</strong>${testsHtml}</div>` +
    (configs
      ? `<div><strong style="font-size:13px">Guardrail configuration</strong>${configs}</div>`
      : "") +
    `</div><div class="col-foot muted" style="border-top:1px solid var(--asago-border);padding:6px 10px;background:var(--asago-subtle);font-size:13px">${tests.length} checks · ${blocked ? "attack blocked" : "attack passed"}</div></div>`
  );
}
init();
