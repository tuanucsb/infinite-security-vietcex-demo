import { inputEvidence, softwareGraph } from "./evidence.js";
import { el, btn, clear } from "./util.js";
import { PUBLIC } from "./mode.js";
import { disclosure } from "./product.js";
import { panel, table, pill, badge, textField, selectField } from "./ui.js";
const REVIEW = { linked_finding: "Linked finding", identity_required: "Version needed", advisory_coverage_unverified: "No matching finding" };
const words = (s) => REVIEW[s] || String(s || "Unknown").replaceAll("_", " ");
const stamp = (s) => new Date(s).toLocaleString("en-US", { timeZone: "America/Los_Angeles", dateStyle: "medium", timeStyle: "short" }) + " PT";
export function softwareSummary(main, m, go) {
  const t = m.software_tracker;
  if (!t) return;
  if (t.error) { main.appendChild(panel("Software tracker unavailable", t.error)); return; }
  if (!t.assets?.length) return;
  const n = t.counts;
  const box = panel("Software investigations", `${n.incidents} active investigations · ${n.open_findings} open software/watch findings · ${n.verified_findings} verified fixes. Snapshot: ${t.origin === "synthetic_fixture" ? "VietCEX reference estate" : t.scenario || "imported"}.`);
  box.append(el("p", "vx-small vx-muted", t.notice), btn("Review software investigations", "vx-btn vx-btn-primary", () => go({ view: "incidents", filter: "software" })));
  main.appendChild(box);
}
export function softwareQueue(box, m, go, manage, selected) {
  const t = m.software_tracker;
  if (PUBLIC && !t) {
    box.appendChild(panel("Software investigations excluded", "This synthetic release includes no software inventory. Open Response cases to inspect the incident evidence."));
    box.appendChild(btn("Open response cases", "vx-btn", () => go({ view: "incidents", filter: "live" })));
    return;
  }
  if (!t || t.error) { box.appendChild(panel("Software tracker unavailable", t?.error || "No software snapshot is available.")); return; }
  const n = t.counts;
  box.appendChild(el("p", "vx-small vx-muted", `${t.notice} Snapshot ${stamp(t.snapshot_at)}.`));
  box.appendChild(panel("Tracker review", `${n.incidents} investigations · ${n.findings} findings = ${n.open_findings} open + ${n.verified_findings} verified. Record checks: ${words(t.audit.status)}. ${t.audit.scope}`));
  if (t.audit.errors.length) box.appendChild(el("p", "vx-error", t.audit.errors.join(" · ")));
  const bar = el("div", "vx-filterbar");
  const search = textField("Search investigations", "Incident, asset or owner");
  const severity = selectField("Severity", [["all", "All severities"], ["Critical", "Critical"], ["High", "High"]], "all");
  bar.append(search.node, severity.node);
  box.appendChild(bar);
  const list = el("div"), detail = el("div");
  detail.setAttribute("aria-live", "polite");
  detail.setAttribute("tabindex", "-1");
  box.append(list, detail);
  const names = (ids) => ids.map((id) => t.assets.find((a) => a.id === id)?.hostname || id).join(", ");
  const show = (c) => {
    clear(detail);
    const card = panel(`${c.id} · ${c.title}`, `${words(c.classification)} · first signal ${stamp(c.first_seen)}`);
    card.append(pill(c.severity), badge(c.status), el("p", null, `Assets: ${names(c.asset_ids)}`), el("p", "vx-small vx-muted", c.asset_ids.join(" · ")));
    card.appendChild(el("h3", "vx-h3", "Investigation evidence"));
    for (const s of c.signals) card.append(el("p", null, s.description), el("p", "vx-small vx-muted", `${s.id} · ${stamp(s.observed_at)} · generated scenario signal`));
    card.append(el("p", null, c.uncertainty), el("h3", "vx-h3", "Next action"), el("p", null, c.next_action));
    card.append(el("h3", "vx-h3", "Linked findings"));
    card.appendChild(table(["Finding", "Source", "Status"], t.findings.filter((f) => c.finding_ids.includes(f.id)).map((f) => [disclosure(`${f.title} · ${f.id}`, (d) => {
      d.append(softwareGraph(f, t, names([f.asset_id])), el("p", null, f.action));
    }), f.advisory_id || f.provider_finding_id || f.kind, words(f.status)])));
    if (c.patch_ids.length) {
      card.appendChild(el("h3", "vx-h3", "Patch work"));
      card.appendChild(table(["Job", "Package", "State", "Evidence"], t.patches.filter((p) => c.patch_ids.includes(p.id)).map((p) => [p.id, `${p.package}: ${p.from_version} → ${p.target_version}`, words(p.status), p.evidence])));
    }
    card.append(el("h3", "vx-h3", "Required before closure"), el("p", null, c.closure_requires), el("p", "vx-small vx-muted", "A verified package fix does not close an investigation. Closure and containment require independent incident evidence."));
    manage(card, c, m, "software_case");
    const events = (m.activity || []).filter((e) => e.record_id === c.id);
    if (events.length) card.appendChild(disclosure(`Activity (${events.length})`, (d) => events.forEach((e) => d.appendChild(el("p", "vx-small", `${e.at} · ${e.actor} · ${e.note || JSON.stringify(e.changes)}`)))));
    detail.append(card, inputEvidence(c.id));
  };
  const draw = (preserveDetail = false) => {
    clear(list); if (!preserveDetail) clear(detail);
    const q = search.input.value.toLowerCase();
    const rows = t.cases.filter((c) => (severity.input.value === "all" || c.severity === severity.input.value) && `${c.id} ${c.title} ${c.owner} ${names(c.asset_ids)}`.toLowerCase().includes(q))
      .sort((a, b) => Number(b.severity === "Critical") - Number(a.severity === "Critical") || a.id.localeCompare(b.id));
    list.appendChild(el("p", "vx-small", `${rows.length} of ${n.incidents} investigations`));
    if (!preserveDetail && rows.length) show(rows.find(c => c.id === selected) || rows[0]);
    if (!rows.length) list.appendChild(el("p", "vx-small", "No matching investigations. Clear the search or change severity."));
    list.appendChild(table(["Priority", "Investigation", "Assets", "Owner", "Stage", "Open findings"], rows.map((c) => [pill(c.severity), btn(`${c.id} · ${c.title} · View details →`, "vx-btn vx-btn-quiet", () => {
      selected = c.id;
      show(c);
      history.replaceState(null, "", "#page=incidents&filter=software:" + c.id);
      detail.focus?.({preventScroll:true});
      detail.scrollIntoView?.({block:"start"});
    }), names(c.asset_ids), c.owner, badge(c.status), String(c.open_findings)])));
  };
  [search.input, severity.input].forEach((input) => input.addEventListener("input", () => draw()));
  box.addEventListener("workspace-record-updated", () => draw(true));
  draw();
  if (selected && t.cases.some(c => c.id === selected)) {
    requestAnimationFrame(() => { if (detail.isConnected) detail.scrollIntoView({block:"start"}); });
  }
  box.appendChild(disclosure(`Finding coverage (${n.findings})`, (d) => {
    d.appendChild(el("p", "vx-small", Object.entries(n.dispositions).map(([k, v]) => `${words(k)}: ${v}`).join(" · ")));
    d.appendChild(table(["Finding", "Asset", "Disposition", "Incident", "Status / applicability", "Action"], t.findings.map((f) => [f.title, names([f.asset_id]), words(f.disposition), f.incident_ids.join(", ") || "—", `${words(f.status)}${f.applicability ? " / " + words(f.applicability) : ""}`, f.action])));
  }));
  box.appendChild(disclosure(`Installation coverage (${n.installations})`, (d) => {
    d.appendChild(el("p", "vx-small", "Every installation is accounted for."));
    d.appendChild(table(["Asset", "Software", "Observed version", "Review"], t.installations.map((p) => [p.hostname, p.name, p.version || "Unknown", words(p.review)])));
  }));
  box.appendChild(disclosure(`Recent vendor advisory review · ${t.upstream_review.reviewed_on}`, (d) => {
    d.appendChild(el("p", null, t.upstream_review.scope));
    for (const r of t.upstream_review.items) {
      d.append(el("h3", "vx-h3", `${r.product} · ${words(r.status)}`), el("p", null, r.summary), el("p", "vx-small", r.applicability));
      if (r.url) { const a = el("a", "vx-link", "Vendor source"); a.href = r.url; a.target = "_blank"; a.rel = "noopener noreferrer"; d.appendChild(a); }
    }
  }));
  box.appendChild(disclosure(`Campaign intelligence (${t.bulletins.length})`, (d) => {
    for (const b of t.bulletins) d.appendChild(el("p", "vx-small", `${b.id} · ${b.title || b.summary || b.category} · ${words(b.relevance)} · ${names(b.linked_assets || []) || "No inventory match"}`));
  }));
  if (!PUBLIC) box.appendChild(btn("Open fleet and patch monitoring", "vx-btn", () => go({ view: "architecture", filter: "securitywatch" })));
}

export function softwareFindings(main, tracker, selected) {
  if (!tracker?.findings?.length) return;
  const list = disclosure(`Software findings (${tracker.findings.length}) · View details`, (body) => {
    body.appendChild(el("p", "vx-small", "Select a finding for its recommended action. A finding can require remediation without an associated incident."));
    const assets = new Map(tracker.assets.map(a => [a.id, a.hostname]));
    for (const f of tracker.findings) {
      const item = disclosure(`${f.priority} · ${f.title.replace(" :", ":")} · ${assets.get(f.asset_id) || f.asset_id}`, (d) => {
        d.append(el("p", "vx-small vx-muted", [f.id, f.advisory_id || f.provider_finding_id || words(f.kind), words(f.status), words(f.disposition)].join(" · ")),
          el("p", "vx-small", [f.service, f.owner, f.source, f.evidence_state].filter(Boolean).join(" · ")),
          el("p",null,f.applicability==="unknown"?"Applicability is unresolved. Match the deployed component and version to the advisory before counting this as an affected system.":f.applicability==="affected"?"An affected component requires review. This evidence alone cannot show whether customer activity was compromised.":"Check the reported configuration against the current asset record. Confirm the change independently before closure."),
          el("p", null, f.action));
        d.appendChild(softwareGraph(f, tracker, assets.get(f.asset_id) || f.service));
        if (f.applicability) d.appendChild(el("p", "vx-small", f.applicability));
        if (!f.incident_ids.length) d.appendChild(el("p", "vx-small", "No incident linked to this finding."));
        for (const id of f.incident_ids) {
          const link = el("a", "vx-link", "Open investigation " + id + " →");
          link.href = "#page=incidents&filter=software:" + id;
          d.appendChild(link);
        }
      });
      const permalink=el("a","vx-link","Open standalone finding →");
      permalink.href="#page=findings&software="+encodeURIComponent(f.id);
      item.appendChild(permalink);
      if(f.id===selected){
        item.open=true;
        requestAnimationFrame(()=>{if(item.isConnected)item.scrollIntoView({block:"start"})});
      }
      body.appendChild(item);
    }
  });
  if(selected){
    list.open=true;
    if(!tracker.findings.some(f=>f.id===selected))main.appendChild(el("p","vx-review-advice","That software record is unavailable. Choose a finding below."));
  }
  main.appendChild(list);
}
