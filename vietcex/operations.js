import * as custody from "./custody.js";
import * as review from "./review.js";
import { S, bump, isCurrent, writeHash } from "./state.js";
import { request } from "./api.js";
import { el, clear, errorBox } from "./util.js";
import * as dashboard from "./dashboard.js";
import * as queues from "./queues.js";
import * as twin from "./twin.js";
import * as manual from "./manual.js";
import * as controls from "./controls.js";
import { readinessPage } from "./crypto.js";
import * as assurance from "./assurance.js";
import * as tasks from "./tasks.js";
let go = () => {};
export function init(hooks) { go = hooks.go; }
export const management = queues.management;
export { STATUS } from "./ui.js";
import {render as executive} from "./desk.js";
const PAGES = {
  ...Object.fromEntries(["landing","engineering","operations","treasury","governance","timing","board","lab","about"].map(view=>[view,(main,m)=>executive(main,m,go,view,S.filter)])),
  cloud: (main,m) => review.cloud(main,m,go,S.filter),
  compliance: (main,m) => review.compliance(main,m,go,S.filter),
  withdrawals: (main,m) => review.withdrawals(main,m,go,S.filter),

  custody: main => custody.custody(main,go,S.filter),
  risk: main => custody.risk(main,go,S.filter),
  complete: (main, m) => dashboard.render(main, m, go, () => load(clear(main))),
  incidents: (main, m) => queues.incidents(main, m, go),
  findings: (main, m) => queues.findings(main, m, go),
  response: (main, m) => queues.response(main, m, go),
  twins: (main, m) => twin.render(main, m, go),
  replays: (main, m) => twin.render(main, m, go),
  manual: (main, m) => manual.render(main, m, go),
  controls: (main, m) => controls.render(main, m, go),
  crypto: (main, m) => readinessPage(main, m.crypto_readiness, go, S.filter, (tab) => {
    S.filter = tab;
    writeHash();
  }),
  assurance: (main, m) => assurance.render(main, m, go),
  work: (main, m) => tasks.render(main, m, go),
};
export async function load(main) {
  const { gen, signal } = bump();
  main.setAttribute("aria-busy", "true");
  main.appendChild(el("p", "vx-muted", "Loading the security workspace…"));
  try {
    const model = await request("/api/vietcex/workspace", { signal });
    if (!isCurrent(gen)) return;
    S.workspace = model;
    clear(main);
    main.removeAttribute("aria-busy");
    (PAGES[S.view] || PAGES.landing)(main, model);
  } catch (e) {
    if (!isCurrent(gen) || e.superseded) return;
    main.removeAttribute("aria-busy");
    clear(main).appendChild(errorBox(e, () => load(clear(main))));
  }
}
