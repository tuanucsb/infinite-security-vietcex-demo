import { request } from "./api.js";
import { el, btn, clear, errorBox, tabs } from "./util.js";
import { panel, table, selectField, textField } from "./ui.js";
const words = value => String(value || "unknown").replace(/_/g, " ");
const requests = new WeakMap();
let selectedScenario = null;
let selectedView = "fleet";
const date = value => value ? new Date(value).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Unknown";
const chip = (value, tone = "muted") => el("span", `vx-outcome vx-outcome-${tone}`, words(value));
function reference(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return el("span", null, "No HTTPS source link");
    const link = el("a", null, parsed.hostname);
    link.href = parsed.href; link.target = "_blank"; link.rel = "noopener noreferrer";
    return link;
  } catch (_) { return el("span", null, "Source link unavailable"); }
}
function facts(pairs) {
  const out = el("div", "vx-arch-facts");
  pairs.forEach(([label, value]) => { const cell = el("div", "vx-arch-fact"); cell.append(el("span", "vx-small vx-muted", label), el("strong", null, String(value))); out.appendChild(cell); });
  return out;
}
export async function render(box, scenario = selectedScenario) {
  selectedScenario = scenario;
  const generation = (requests.get(box) || 0) + 1;
  requests.set(box, generation);
  clear(box).appendChild(el("p", "vx-muted", "Loading security watch…"));
  try {
    const d = await request("/api/vietcex/security-watch" + (scenario ? `?scenario=${encodeURIComponent(scenario)}` : ""));
    if (!box.isConnected || requests.get(box) !== generation) return;
    clear(box);
    const head = panel("Security watch", "Review installed software, threats and patch evidence. Registry image checks and runtime scans are tracked separately.");
    if (d.replay) {
      head.appendChild(el("p", "vx-callout", d.replay.notice));
      head.appendChild(el("p", "vx-small vx-muted", `Snapshot time: ${date(d.replay.clock)} · ${new Date(d.replay.clock).getFullYear()} · times shown in your local timezone`));
      const stages = el("div", "vx-row");
      stages.setAttribute("role", "group"); stages.setAttribute("aria-label", "Synthetic monitoring stages");
      d.replay.stages.forEach(s => {
        const button = btn(s.label, "vx-btn", () => render(box, s.id));
        button.setAttribute("aria-pressed", String(s.id === d.replay.scenario));
        if (s.id === d.replay.scenario) button.classList.add("vx-btn-primary");
        stages.appendChild(button);
      });
      head.append(stages, el("p", "vx-small", d.replay.stages.find(s => s.id === d.replay.scenario).description));
      head.appendChild(facts([["Computers", d.counts.computers], ["AWS resources", d.counts.aws_resources], ["Software installations", d.counts.packages], ["Open findings", d.counts.open], ["Verified patches", `${d.counts.verified_patches} / ${(d.patches || []).length}`]]));
    } else {
      head.append(el("p", "vx-small", `${d.counts.assets} assets · ${d.counts.packages} packages · ${d.counts.findings} findings · Coverage: ${words(d.coverage)}`),
        el("p", "vx-small vx-muted", `Assessed ${date(d.assessed_at)}. Imported snapshots are not continuous monitoring. Refresh sources separately.`),
        btn("Recheck snapshot", "vx-btn", () => render(box)), btn("Explore synthetic fleet", "vx-btn", () => render(box, "advisories")));
      if (!d.assets.length) head.appendChild(el("p", "vx-callout", "No deployed inventory connected. Missing data does not mean no vulnerabilities."));
    }
    box.appendChild(head);
    const views = [{ id: "fleet", label: "Computers & AWS" }, { id: "patches", label: "Updates & patches" },
      { id: "findings", label: "Findings" }, { id: "intelligence", label: "External developments" }, { id: "coverage", label: "Source health" }];
    const view = tabs(views, selectedView, (content, id) => {
      selectedView = id;
      ({ fleet, patches, findings, intelligence, coverage })[id](content, d);
    }, "Security watch views");
    box.appendChild(view.node);
    if (d.timeline) {
      const history = panel("Monitoring timeline", "Inventory, advisory, installation and verification events for the selected snapshot.");
      history.appendChild(table(["Time", "Stage", "What changed"], d.timeline.map(e => [date(e.at), e.title, e.detail])));
      box.appendChild(history);
    }
  } catch (e) {
    if (requests.get(box) === generation && box.isConnected) clear(box).appendChild(errorBox(e, () => render(box, scenario)));
  }
}
function fleet(box, d) {
  const p = panel("Computers, software installations and AWS workloads", "Open an asset to inspect installed and running versions, agent health, ownership and deployment evidence.");
  const search = textField("Find an asset or software", "Hostname, owner, PHP, Chrome, AWS…");
  const scope = selectField("Asset type", [["all", "All assets"], ["computers", "Computers & servers"], ["aws", "AWS workloads"]], "all");
  const toolbar = el("div", "vx-filter-row"); toolbar.append(search.node, scope.node);
  const rows = el("div");
  const draw = () => {
    clear(rows);
    const assets = d.assets.filter(a => {
      const aws = (a.asset_type || "").startsWith("AWS");
      return (scope.input.value === "all" || (scope.input.value === "aws" ? aws : !aws)) &&
        JSON.stringify([a.hostname, a.id, a.service, a.owner, a.software]).toLowerCase().includes(search.input.value.toLowerCase());
    });
    if (!assets.length) { rows.appendChild(el("p", "vx-muted", "No assets match this view.")); return; }
    assets.forEach(a => {
      const detail = el("details", "vx-work-panel");
      const active = d.findings.filter(f => f.asset_id === a.id && f.status !== "verified_fixed");
      const summary = el("summary");
      summary.append(el("strong", null, a.hostname || a.service || a.id), document.createTextNode(` · ${a.asset_type || "Asset"} · ${a.software.length} installations · ${active.length} open findings`));
      detail.appendChild(summary);
      const age = (new Date(d.assessed_at) - new Date(a.endpoint?.last_seen_at)) / 3600000;
      const heartbeat = a.endpoint ? a.endpoint.agent_installed !== true ? "not enrolled" :
        !Number.isFinite(age) || age < 0 ? "unknown" : age > 1 ? "not reporting" : "reporting" : "workload scan";
      detail.appendChild(facts([["Owner", a.owner || "Unassigned"], ["Agent / telemetry", heartbeat], ["Last observation", date(a.observed_at)], ["Internet facing", a.exposure?.internet_facing === true ? "Yes" : a.exposure?.internet_facing === false ? "No" : "Unknown"]]));
      detail.appendChild(el("p", "vx-small", `${a.os || "OS unknown"} · ${a.environment || "Unknown environment"} · ${a.location || "Unknown location"}`));
      const identity = el("p", "vx-small vx-muted", `Resource ID: ${a.id}${a.account_id ? ` · AWS account: ${a.account_id}` : ""}`);
      identity.style.overflowWrap = "anywhere"; detail.appendChild(identity);
      if (a.endpoint?.reboot_pending) detail.appendChild(el("p", "vx-callout", "Reboot pending: the installed patch has not replaced the running version."));
      detail.appendChild(table(["Software", "Running / observed version", "Installed on disk", "Installed", "Approval"], a.software.map(s => [
        s.name, s.version || "Unknown", s.installed_version || s.version || "Unknown", date(s.installed_at), s.approved === false ? "Unapproved" : "Not specified"
      ])));
      if (a.artifact_digest) { const digest = el("p", "vx-small vx-muted", `Deployment artifact: ${a.artifact_digest}`); digest.style.overflowWrap = "anywhere"; detail.appendChild(digest); }
      active.forEach(f => detail.appendChild(el("p", "vx-small", `${f.priority} · ${f.title}`)));
      rows.appendChild(detail);
    });
  };
  search.input.addEventListener("input", draw); scope.input.addEventListener("change", draw);
  p.append(toolbar, rows); box.appendChild(p); draw();
}
function patches(box, d) {
  const p = panel("Updates and patch verification", "A runtime scan verifies a running version. An image scan covers only the registry artifact. Failed, offline and reboot-pending updates stay open.");
  const items = d.patches || [];
  if (!items.length) p.appendChild(el("p", "vx-muted", d.replay ? "Select ‘2. Detect new threats’ to see the patch queue created from new advisories." : "No patch-job evidence imported."));
  const tones = { verified_fixed: "ok", failed: "danger", blocked_offline: "danger", reboot_pending: "warn", installed_awaiting_scan: "warn", scheduled: "muted" };
  items.forEach(patch => {
    const item = el("article", "vx-work-panel");
    item.append(el("h3", "vx-h3", `${patch.id} · ${patch.hostname} · ${patch.package}`), chip(patch.status, tones[patch.status]),
      el("p", "vx-small", `${patch.from_version} → ${patch.target_version} · Owner: ${patch.owner} · Due: ${date(patch.due_at)}`), el("p", "vx-small", patch.evidence));
    if (patch.verification) {
      const receipt = el("p", "vx-small vx-muted", `${patch.verification.id} · Rescan ${date(patch.verification.scanned_at)} · ${words(patch.verification.scope || "observed")} version ${patch.verification.observed_version} · ${patch.verification.artifact_digest}`);
      receipt.style.overflowWrap = "anywhere"; item.appendChild(receipt);
    }
    p.appendChild(item);
  });
  box.appendChild(p);
}
function findings(box, d) {
  const queue = panel("What needs attention", "A fix must be tested, deployed and verified on the running asset. Missing findings alone do not prove repair.");
  const filter = selectField("Finding type", [["all", "All findings"], ["vulnerability", "Vulnerable software"], ["aws", "AWS findings"], ["endpoint", "Endpoint health & software"], ["patch", "Patch and reboot issues"], ["intelligence", "Threat intelligence"], ["exposure", "Internet-facing assets"], ["end_of_support", "End of support"], ["coverage", "Coverage gaps"]], "all");
  const status = selectField("Finding state", [["open", "Open / awaiting verification"], ["verified_fixed", "Verified fixed"], ["all", "All states"]], "open");
  const rows = el("div");
  function draw() {
    clear(rows);
    const items = d.findings.filter(f => (filter.input.value === "all" || f.kind === filter.input.value) &&
      (status.input.value === "all" || (status.input.value === "open" ? f.status !== "verified_fixed" : f.status === "verified_fixed")));
    if (!items.length) { rows.appendChild(el("p", "vx-muted", "No matching findings. Check Source health before interpreting an empty queue.")); return; }
    items.forEach(f => {
      const detail = el("details", "vx-work-panel");
      detail.appendChild(el("summary", null, `${f.priority} · ${f.service} · ${f.title}`));
      detail.append(el("p", "vx-small", `Owner: ${f.owner} · ${words(f.status)} · ${words(f.change)} · Source evidence: ${words(f.evidence_state)}`), el("p", "vx-small", f.action));
      if (f.applicability) detail.appendChild(el("p", "vx-small", `Applicability: ${words(f.applicability)}. Known exploited: ${f.known_exploited === true ? d.replay ? "yes (scenario signal)" : "yes" : "not established"}.`));
      if (f.fixed_versions) detail.appendChild(el("p", "vx-small", `Advisory fix versions: ${f.fixed_versions.join(", ") || "No fix listed"}. Check the applicable release branch.`));
      if (f.provider_status) detail.appendChild(el("p", "vx-small", `AWS status at observation: ${f.provider_status} · Severity: ${f.severity}`));
      if (f.endpoint) detail.appendChild(el("p", "vx-small", `Endpoint: ${f.endpoint} · Observation: ${words(f.observation_state)}`));
      detail.appendChild(el("p", "vx-small vx-muted", `First seen: ${date(f.first_seen)} · Last seen: ${date(f.last_seen)}`));
      if (f.verification) detail.appendChild(el("p", "vx-small", `Verified by ${f.verification.id} (synthetic scan).`));
      (f.references || []).forEach(r => detail.appendChild(reference(r.url)));
      rows.appendChild(detail);
    });
  }
  filter.input.addEventListener("change", draw); status.input.addEventListener("change", draw);
  const toolbar = el("div", "vx-filter-row"); toolbar.append(filter.node, status.node);
  queue.append(toolbar, rows); box.appendChild(queue); draw();
}
function intelligence(box, d) {
  const intel = panel("External developments", d.replay ? "Scenario intelligence mapped to the monitored estate. Unmapped bulletins remain visible for triage." : "Unmapped bulletins remain visible for triage. Relevance is not evidence of compromise.");
  intel.appendChild(table(["Development", "Category", "Published", "Linked assets", "Source"], d.bulletins.map(b => [b.title, b.category, date(b.published_at), b.linked_assets.join(", ") || "Unmapped", d.replay ? "Scenario feed" : reference(b.url)])));
  box.appendChild(intel);
}
function coverage(box, d) {
  const p = panel("Monitoring coverage", `Coverage: ${words(d.coverage)}. Fresh sources do not guarantee full fleet coverage; offline and unmanaged endpoints remain gaps.`);
  p.appendChild(table(["Source", "State", "Last collected", "Integration"], d.sources.map(s => [s.name, words(s.state), date(s.checked_at), s.detail || words(s.integration)])));
  box.appendChild(p);
}
