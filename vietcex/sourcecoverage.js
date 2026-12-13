import { S } from "./state.js";
import { request } from "./api.js";
import { el, clear, errorBox } from "./util.js";
import { panel, table } from "./ui.js";
const chip = (tone, label) => el("span", `vx-outcome vx-outcome-${tone}`, label);
const DISP_TONE = { requirements: "ok", requirements_parallel_edition: "muted", research: "warn", reference: "muted", document_control: "muted",
  document_title: "muted", open_item: "warn", assertion: "warn", context_example: "muted" };
const DEP_TONE = { unavailable: "danger", candidate_available: "warn" };
const words = (s) => String(s || "—").replace(/_/g, " ");
function state() { S.cov = S.cov || { view: "sources", src: "", disp: "" }; return S.cov; }
export function render(box) {
  clear(box).appendChild(el("p", "vx-muted", "Loading…"));
  const go = async () => {
    try {
      const [d, f] = await Promise.all([request("/api/vietcex/baseline/source-coverage"), request("/api/vietcex/baseline/foundation")]);
      d.canonical_foundation = f;
      clear(box); draw(box, d);
    }
    catch (e) { clear(box).appendChild(errorBox(e, go)); }
  };
  go();
}
function fact(k, v) {
  const f = el("div", "vx-arch-fact");
  f.append(el("span", "vx-small vx-muted", k), el("strong", null, v));
  return f;
}
function draw(box, d) {
  if (d.canonical_foundation) {
    const f = d.canonical_foundation;
    const p = panel(`VietCEX canonical foundation · ${f.version}`, f.note);
    p.appendChild(el("p", "vx-small", `${f.documents.length} documents · ${f.blocks.toLocaleString()} blocks · ${f.requirement_records} requirement records · ${f.unresolved_bindings} unresolved bindings`));
    p.appendChild(el("p", "vx-small vx-muted", `${f.documents_without_requirement_binding} documents have no C00/C01 requirement binding yet. Importing their text does not establish executable assessment coverage.`));
    const more = el("details");
    more.appendChild(el("summary", null, "Browse canonical documents and requirement coverage"));
    more.appendChild(table(["ID", "Document", "Requirement records", "Assessment coverage"], f.documents.map((doc) => {
      const link = el("a", null, doc.title);
      link.href = doc.url;
      link.target = "_blank";
      link.rel = "noopener";
      return [doc.id, link, String(doc.requirement_records), words(doc.assessment_coverage)];
    })));
    p.appendChild(more);
    box.appendChild(p);
  }
  if (!d.available) { box.appendChild(panel("Source coverage not generated", d.why)); return; }
  const c = d.counts;
  const head = panel(`${c.docx_sources} Information Security documents · ${c.sections} sections · ${c.requirements_distinct ?? c.requirements} distinct obligations`, d.note);
  const facts = el("div", "vx-arch-facts");
  const disp = c.sections_by_disposition || {};
  [["Sections accounted for", `${c.sections - (c.unaccounted_sections || 0)} of ${c.sections}`],
    ["Text blocks accounted for", `${c.blocks - c.unaccounted_blocks} of ${c.blocks}`],
    ["Distinct obligations", `${c.requirements_distinct ?? c.requirements} of ${c.requirements} clauses`],
    ["Restated clauses merged", `${c.requirements_merged_as_duplicates || 0} duplicates · ${c.requirements_merged_into_seed || 0} into seeded requirements`],
    ["With more than one anchor", `${c.requirements_with_multiple_anchors} of ${c.requirements}`],
    ["Research items (not requirements)", `${c.research_items}`], ["Conflicts kept side by side", `${c.conflicts}`],
    ["Sections that are requirements", `${disp.requirements || 0} of ${c.sections}`], ["Adopted", "0 (all IN REVIEW, unsigned)"]].forEach(([k, v]) => facts.appendChild(fact(k, v)));
  head.appendChild(facts);
  head.appendChild(el("p", "vx-small vx-muted", `Policy basis ${d.policy_version} · generated ${d.generated_at}`));
  box.appendChild(head);
  const a = state();
  const seg = el("div", "vx-seg");
  seg.setAttribute("role", "group");
  seg.setAttribute("aria-label", "Source coverage views");
  const VIEWS = [["sources", "Documents and copies"], ["sections", "Section disposition"], ["conflicts", "Conflicts"],
    ["dependencies", "Missing inputs"], ["research", "Research and decisions"]];
  const out = el("div");
  const show = () => {
    seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === a.view)));
    clear(out);
    ({ sources, sections, conflicts, dependencies, research })[a.view](out, d);
  };
  VIEWS.forEach(([v, label]) => {
    const b = el("button", "vx-seg-btn", label);
    b.type = "button"; b.dataset.v = v;
    b.addEventListener("click", () => { a.view = v; show(); });
    seg.appendChild(b);
  });
  box.append(seg, out);
  show();
}
function sources(out, d) {
  const p = panel("Indexed documents", "The eight documents in the Technology Documentation · Information Security folder, plus one procedure set indexed by digest only. Each is identified by its SHA-256, not by its name.");
  p.appendChild(table(["ID", "Document", "Kind", "Authority", "Adoption", "Editions", "Sign-off", "Sections", "Obligations", "Research", "Digest"],
    d.sources.map((s) => [s.id, s.title, words(s.record_type || s.kind), words(s.authority), words(s.adoption_state),
      (s.editions || []).filter((e) => e.edition !== "document_control").map((e) => words(e.edition)).join(", ") || "—",
      s.cto_sign_off ? chip("warn", words(s.cto_sign_off)) : "—", String(s.sections), String(s.requirements), String(s.research_items),
      (() => { const code = el("code", "vx-small", s.sha256 ? s.sha256.slice(0, 12) : "not read"); if (s.sha256) code.title = s.sha256; return code; })()])));
  out.appendChild(p);
  const q = panel("Copies in the separate top-level folder", "The product first indexed a sibling Information Security folder. Each copy is reconciled with its nested document explicitly; nothing is substituted by matching names.");
  q.appendChild(table(["Copy", "Title", "Nested document", "Relation", "Which governs"],
    d.siblings.map((s) => [s.id, s.title || "—", s.nested_counterpart || "none", chip(/identical/.test(s.relation || "") ? "ok" : /differ|disput/.test(s.relation || "") ? "warn" : "muted", words(s.relation)), words(s.supersession)])));
  out.appendChild(q);
}
function sections(out, d) {
  const a = state();
  const p = panel("What every section became", "Every heading in every edition has one disposition. Parallel-edition sections restate the primary edition and are kept as duplicate anchors on the same obligations; edition variants are flagged.");
  const bar = el("div", "vx-filter-row");
  const src = el("select", "vx-select");
  src.setAttribute("aria-label", "Document");
  [["", "All documents"], ...d.sources.map((s) => [s.id, `${s.id} · ${s.title}`])].forEach(([v, l]) => { const o = el("option", null, l); o.value = v; src.appendChild(o); });
  src.value = a.src;
  const dsel = el("select", "vx-select");
  dsel.setAttribute("aria-label", "Disposition");
  const kinds = [...new Set(d.sections.map((s) => s.disposition))].sort();
  [["", "All dispositions"], ...kinds.map((k) => [k, words(k)])].forEach(([v, l]) => { const o = el("option", null, l); o.value = v; dsel.appendChild(o); });
  dsel.value = a.disp;
  bar.append(src, dsel);
  p.appendChild(bar);
  const holder = el("div");
  const fill = () => {
    a.src = src.value; a.disp = dsel.value;
    const rows = d.sections.filter((s) => (!a.src || s.source === a.src) && (!a.disp || s.disposition === a.disp));
    clear(holder).appendChild(el("p", "vx-small vx-muted", `${rows.length} of ${d.sections.length} sections`));
    holder.appendChild(table(["Locator", "Edition", "Section", "Disposition", "Why", "Obligations", "Research", "Duplicates", "Work packages"],
      rows.map((s) => [`${s.source} ${s.loc}`, words(s.edition), s.title, chip(DISP_TONE[s.disposition] || "muted", words(s.disposition)), s.why || "—",
        String(s.requirements), String(s.research_items), String(s.duplicates), (s.work_packages || []).join(", ") || "—"])));
  };
  src.addEventListener("change", fill);
  dsel.addEventListener("change", fill);
  p.appendChild(holder);
  out.appendChild(p);
  fill();
}
function conflicts(out, d) {
  d.conflicts.forEach((cf) => {
    const p = panel(`${cf.id} · ${cf.title}`, `Depends on ${(cf.decisions || []).join(", ") || "no decision"}. All positions are kept; none is chosen here.`);
    p.appendChild(table(["Source", "Edition", "Locator", "Located", "What it says", "Excerpt"],
      (cf.positions || []).map((x) => [x.source, words(x.edition), x.loc || "—", chip(x.located ? "ok" : "danger", x.located ? "located" : "not located"),
        x.says, el("span", "vx-small vx-muted", (x.excerpt || "").slice(0, 200))])));
    out.appendChild(p);
  });
}
function dependencies(out, d) {
  const p = panel("Inputs the documents rely on but nobody supplied", "Recorded as dependencies. Their contents are not invented; each stays unavailable until the artifact itself is supplied and reviewed.");
  p.appendChild(table(["ID", "Artifact", "State", "Cited at", "Why"],
    d.dependencies.map((x) => [x.id, x.title, chip(DEP_TONE[x.state] || "muted", words(x.state)),
      (x.cited_in || []).map((c) => `${c.source} ${c.loc}`).join(", ") || "—", x.why])));
  out.appendChild(p);
}
function research(out, d) {
  const p = panel("Research decisions D1–D8", "Raised by the research proposal and the remediation plan. A separate namespace from the architecture decisions D01–D08; answering one adopts no policy.");
  p.appendChild(table(["ID", "Decision", "Question", "Owner", "Status"],
    d.research_decisions.map((x) => [x.id, x.title, x.question, x.owner, x.status])));
  out.appendChild(p);
  const q = panel(`${d.research_items.length} research items`, "Claims and proposed controls from the research document. Source-stated and not independently verified; none is a requirement.");
  q.appendChild(table(["ID", "Locator", "Section", "Claim", "Status"],
    d.research_items.map((x) => [x.id, `${x.source} ${x.loc}`, x.section_title || "—", el("span", "vx-small", x.text), words(x.claim_status)])));
  out.appendChild(q);
}
