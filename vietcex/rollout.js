import { S } from "./state.js";
import { request } from "./api.js";
import { el, clear, btn, errorBox, verdictClass, pageHead } from "./util.js";
let go = () => {};
export function init(hooks) { go = hooks.go; }
const INTAKE = [
  ["redacted_tier1", "Check redacted Tier-1 exports"],
  ["leaky_export", "Check an export with a key and PII in it"],
  ["missing_tier1", "Check a set with a Tier-1 file missing"],
];
export function render(main) {
  main.appendChild(pageHead("Reference · the product guide's six phases", "How an exchange rolls it out",
    "From read-only intake to year-round assurance. Reference only; the incident pages are the environment."));
  ((S.guide || {}).phases || []).forEach((p) => {
    const sec = el("section", "vx-card vx-phase");
    sec.dataset.phase = String(p.n);
    sec.appendChild(el("h2", "vx-h2", `Phase ${p.n} · ${p.title} (${p.when})`));
    const ul = el("ul", "vx-bullets");
    p.summary.forEach((t) => ul.appendChild(el("li", null, t)));
    sec.appendChild(ul);
    if (p.actions && p.actions.length) {
      sec.appendChild(el("p", "vx-small vx-muted", `In the guide: ${p.actions.map((a) => a.label).join(" · ")}`));
    }
    if (p.n === 1) {
      const out = el("div", "vx-small");
      out.setAttribute("aria-live", "polite");
      const row = el("div", "vx-row");
      INTAKE.forEach(([preset, label]) => row.appendChild(btn(label, "vx-btn", async () => {
        clear(out).appendChild(el("span", "vx-muted", "Running the local intake check…"));
        try {
          const r = await request("/api/vietcex/intake-check", { body: { preset } });
          const rep = r.report;
          clear(out);
          out.appendChild(el("span", `vx-verdict ${verdictClass(rep.decision)}`, rep.decision));
          out.appendChild(el("span", null, ` exit ${r.exit_code} · ${rep.files_scanned} files (synthetic) · ${r.label}`));
        } catch (e) {
          clear(out).appendChild(errorBox(e));
        }
      })));
      sec.appendChild(row);
      sec.appendChild(out);
    }
    main.appendChild(sec);
  });
}
