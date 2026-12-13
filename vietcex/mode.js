export const PUBLIC = typeof document !== "undefined" && !!document.documentElement && document.documentElement.dataset.vxMode === "public";
const PREVIEW_VIEWS = new Set(["landing", "incidents", "incident", "findings", "response", "manual", "twins", "replays", "controls", "engineering","operations","treasury","governance","complete","timing","board","lab","about","custody","risk","cloud","compliance","withdrawals","crypto", "assurance"]);
export const availableView = (view, isPublic = PUBLIC) => !isPublic || PREVIEW_VIEWS.has(view);
export function supportedRoute(route, isPublic = PUBLIC) {
  return availableView(route.view || "landing", isPublic) ? route : { view: "manual", filter: "about" };
}
const WRITES = {
  "/api/vietcex/approvals/request": "Requesting an approval",
  "/api/vietcex/approvals/sign": "Signing an approval",
  "/api/vietcex/approvals/reject": "Rejecting an approval",
  "/api/vietcex/workspace": "Saving an owner, status, note or declaration",
  "/api/vietcex/reset": "Resetting the environment",
  "/api/vietcex/assurance/recheck": "Re-checking the proofs",
  "/api/vietcex/replay": "Running a simulation again",
  "/api/vietcex/intake-check": "Running an intake check",
};
export function staticKey(path) {
  const u = new URL(path, "https://static.invalid");
  const params = [...u.searchParams.entries()]
    .map(([k, v]) => [k, k === "evidence" || k === "coa" ? v.split(",").filter(Boolean).sort().join(",") : v])
    .filter(([, v]) => v !== "")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return decodeURIComponent(u.pathname).replace(/^\/api\//, "") + (params.length ? `?${params.map(([k, v]) => `${k}=${v}`).join("&")}` : "");
}
export function refuseWrite(path) {
  const what = WRITES[new URL(path, "https://static.invalid").pathname] || "This action";
  const e = new Error(`${what} is switched off in this public preview. Nothing was sent, saved or signed.`);
  e.publicDemo = true;
  e.route = path;
  return e;
}
export const pageUrl = (rel) => new URL(rel, document.baseURI).href;
let indexP = null;
export function snapshotIndex() {
  if (!indexP) indexP = fetch(pageUrl("api/index.json")).then((r) => { if (!r.ok) throw new Error(`The environment's snapshot index is missing (${r.status})`); return r.json(); });
  return indexP;
}
let releaseP = null;
export function release() {
  if (!PUBLIC) return Promise.resolve(null);
  if (!releaseP) releaseP = fetch(pageUrl("release.json")).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return releaseP;
}
export const OFF = {
  approvals: "Approvals are switched off in this public preview. In a pilot, each person the policy names signs with their own account; nobody can sign as someone else, and an approval alone changes nothing.",
  declare: "This preview cannot declare an incident. Confirm any actual deadline independently.",
  manage: "Owners, statuses and notes are read-only in this public preview. In a pilot, the team's changes are saved with who made them.",
  recheck: "Re-checking the proofs needs the engine server, so it is switched off here. The receipt shown is the last recorded run.",
  rerun: "Re-running a simulation needs the engine server, so it is switched off here. The run digests shown were recorded when this environment was built.",
};
