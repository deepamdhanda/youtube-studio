// The public list of connected accounts (names only, never tokens) and which logins need renewing.
import { readJson, writeJson } from "./lib.mjs";
export const publicAccounts = () => readJson("db/accounts.json", []);
export const publish = (list) => { const old = new Map(publicAccounts().map((x) => [x.key, x])); writeJson("db/accounts.json", list.map((a) => ({ ...old.get(a.key), key: a.key, platform: a.platform, handle: a.handle, name: a.name || a.page || a.handle, missing: a.missing || [], longUploads: a.longUploads ?? null, at: a.at || old.get(a.key)?.at || null }))); };
export const mark = (key, patch) => { const l = publicAccounts(), x = l.find((a) => a.key === key); if (x) { Object.assign(x, patch); writeJson("db/accounts.json", l); } };
