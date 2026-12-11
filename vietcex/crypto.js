import { el, btn, tabs } from "./util.js";
import { panel, table } from "./ui.js";
const VIEWS = [
  { id: "inventory", label: "Inventory" },
  { id: "exposure", label: "Exposure" },
  { id: "migration", label: "Migration" },
  { id: "verification", label: "Verification" },
  { id: "advisory", label: "Advisory" },
];
const RESULT = { passes: ["ok", "Passes"], flags: ["warn", "Flags"] };
export function cryptoReadiness(c, go) {
  const byId = Object.fromEntries(c.inventory.map((r) => [r.id, r]));
  const name = (id) => `${id} · ${(byId[id] || {}).system || id}`;
  const box = panel(null);
  box.id = "vx-crypto";
  box.append(el("p", "vx-eyebrow", c.label), el("h2", "vx-h2", "Cryptographic readiness"), el("p", "vx-small", c.preview_note));
  const k = c.counts;
  box.appendChild(el("p", "vx-small vx-muted", `${k.rows} items · ${k.open_actions} with an open next action · ${k.practical_now} practical risk today · ${k.advisories} advisories, reviewed ${c.reviewed}. There is no combined score: each purpose below is judged on its own.`));
  const t = tabs(VIEWS, "inventory", (p, id) => {
    if (id === "inventory") {
      Object.entries(c.purposes).forEach(([purpose, words]) => {
        const rows = c.inventory.filter((r) => r.purpose === purpose);
        if (!rows.length) return;
        p.appendChild(el("h3", "vx-h3", words));
        p.appendChild(table(["Item", "System", "In use today", "Owner"], rows.map((r) => [r.id, r.system, r.today, r.owner])));
      });
    } else if (id === "exposure") {
      p.appendChild(el("p", "vx-small", "No quantum computer able to break today's public-key algorithms is known to exist. The quantum rows below are theoretical exposures that national guidance says to start planning for now; the first group is a risk today with ordinary computers."));
      Object.entries(c.exposures).sort(([, a], [, b]) => a.order - b.order).forEach(([kind, x]) => {
        const rows = c.inventory.filter((r) => r.exposure === kind);
        if (!rows.length) return;
        p.append(el("h3", "vx-h3", x.label), el("p", "vx-small vx-muted", x.words));
        const ul = el("ul", "vx-bullets vx-small");
        rows.forEach((r) => ul.appendChild(el("li", null, `${name(r.id)}: ${r.exposure_note || r.today}`)));
        p.appendChild(ul);
      });
    } else if (id === "migration") {
      p.appendChild(table(["Item", "System", "Today", "Target", "Status", "Owner", "Next action"],
        c.inventory.map((r) => [r.id, r.system, r.today, r.target, c.status_words[r.status], r.owner, r.next_action])));
    } else if (id === "verification") {
      const v = c.verification;
      p.appendChild(el("p", "vx-small", `The engine's configuration auditor, run on the synthetic configuration: ${v.verdict === "SHIP" ? "no rule flagged" : `${v.checks.filter((x) => x.result === "flags").length} of ${v.checks.length} checks flag`}. ${v.scope}`));
      p.appendChild(table(["Check", "Items", "Result"], v.checks.map((x) => {
        const [cls, words] = RESULT[x.result];
        return [x.check, x.rows.join(", "), el("span", `vx-outcome vx-outcome-${cls}`, words)];
      })));
      p.appendChild(el("p", "vx-small vx-muted", `Not read by this check: ${v.not_audited.map(name).join("; ")}.`));
      if (v.canary) {
        const row = el("div", "vx-row");
        row.append(el("span", "vx-small", `Signing-hardware health (CR-10) is checked by the signer-hardware canary: ${v.canary.passed} of ${v.canary.total} self-tests pass. It is not yet connected to the signing hardware.`),
          btn("Open the signer-hardware canary", "vx-btn vx-btn-quiet", () => go({ view: "controls", filter: "canary" })));
        p.appendChild(row);
      }
      p.appendChild(el("h3", "vx-h3", "Not verified"));
      const ul = el("ul", "vx-bullets vx-small");
      c.not_verified.forEach((x) => ul.appendChild(el("li", null, x)));
      p.appendChild(ul);
      p.appendChild(el("p", "vx-small vx-mono", `${v.function} · input ${v.input_sha256.slice(0, 16)}… · output ${v.output_sha256.slice(0, 16)}…`));
    } else {
      c.advisories.forEach((a) => {
        const card = el("section", "vx-card");
        card.appendChild(el("h3", "vx-h3", a.source));
        const src = el("p", "vx-small");
        const link = el("a", null, "Read the source");
        link.href = a.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        src.append(`Published ${a.date} · `, link);
        card.appendChild(src);
        card.appendChild(el("p", null, a.says));
        const dl = el("dl", "vx-facts");
        const fact = (term, val) => { if (val) dl.append(el("dt", null, term), el("dd", null, val)); };
        fact("Theoretical or practical", a.kind_words);
        fact("Applies to VietCEX", a.applies);
        fact("Affected inventory", a.affects.map(name).join("; "));
        fact("Owner", a.owner);
        fact("Next action", a.next_action);
        fact("Correction", a.correction);
        fact("Last reviewed", c.reviewed);
        card.appendChild(dl);
        p.appendChild(card);
      });
    }
  }, "Cryptographic readiness views");
  box.appendChild(t.node);
  return box;
}
