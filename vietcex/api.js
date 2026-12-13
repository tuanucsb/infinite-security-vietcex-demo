import { displayCopy } from "./interpretation.js";
import { PUBLIC, staticKey, refuseWrite, snapshotIndex, pageUrl } from "./mode.js";
const TIMEOUT_MS = 10000;
const CACHE_MAX = 64;
const cache = new Map();
export async function request(path, opts) {
  if (PUBLIC) return fromSnapshot(path, opts);
  return send(path, path, opts);
}
async function fromSnapshot(path, opts) {
  const o = opts || {};
  if (o.body !== undefined) throw refuseWrite(path);
  const index = await snapshotIndex();
  const file = index.files[staticKey(path)];
  if (!file) {
    const e = new Error("This view was not exported to the public preview.");
    e.status = 404;
    e.route = path;
    throw e;
  }
  return send(pageUrl(`api/${file}`), path, { signal: o.signal });
}
async function send(url, path, opts) {
  const { body, token, signal } = opts || {};
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  const onAbort = () => ctl.abort();
  if (signal) {
    if (signal.aborted) ctl.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const r = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctl.signal,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const e = new Error(j.error || `${r.status} ${path}`);
      e.status = r.status;
      e.route = path;
      throw e;
    }
    return PUBLIC && /^\/api\/vietcex\/(workspace|cases\/)/.test(path) ? displayCopy(j) : j;
  } catch (e) {
    if (e && e.name === "AbortError") {
      const superseded = !!(signal && signal.aborted);
      const x = new Error(superseded ? "superseded by a newer request" : `no answer within 10 s`);
      x.superseded = superseded;
      x.route = path;
      throw x;
    }
    if (e && !e.route) e.route = path;
    throw e;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onAbort);
  }
}
export function caseKey(id, stage, evidence, coa) {
  return [id, stage || "incident", (evidence || []).slice().sort().join(","), (coa || []).slice().sort().join(",")].join("|");
}
export async function getCase(id, opts) {
  const { stage = "incident", evidence = [], coa = [], signal } = opts || {};
  const key = caseKey(id, stage, evidence, coa);
  if (cache.has(key)) return cache.get(key);
  const q = new URLSearchParams();
  q.set("stage", stage);
  if (evidence.length) q.set("evidence", evidence.join(","));
  if (coa.length) q.set("coa", coa.join(","));
  const v = await request(`/api/vietcex/cases/${encodeURIComponent(id)}?${q}`, { signal });
  cache.set(key, v);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  return v;
}
export function clearCache() { cache.clear(); }
