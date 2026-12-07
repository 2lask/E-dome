/* ── Un Supabase de poche, en mémoire, pour les épreuves ─────────────────────
   Joue TOUTES les migrations du dépôt dans un Postgres jetable et parle assez
   la langue de Supabase (REST, comptes, fichiers, temps réel) pour faire tourner
   l'application entière sans toucher à la vraie base. Les vraies règles RLS,
   les vrais déclencheurs et les vraies fonctions SQL s'appliquent.

   Ce n'est PAS Supabase : seule la partie de l'API que le site utilise est
   couverte. Une épreuve réussie ici se refait sur la vraie base au lancement.

   Usage (voir docs/BASE-LOCALE.md) :
     node scripts/local-supabase.mjs <dossier où PGlite est installé>
     eval "$(node scripts/local-supabase.mjs --env)"   # variables à charger */
import { createServer } from "node:http";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { openDb, runSql, SQL_FILES } from "./pg-decor.mjs";

const PORT = 54321;
const SECRET = "local-seulement-aucune-valeur"; // ne protège rien : mémoire vive, adresse locale
const b64 = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
const sign = (claims) => {
  const h = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}`;
  return `${h}.${createHmac("sha256", SECRET).update(h).digest("base64url")}`;
};
const verify = (t) => {
  const [h, p, s] = String(t ?? "").split(".");
  if (!s || createHmac("sha256", SECRET).update(`${h}.${p}`).digest("base64url") !== s) return null;
  const c = JSON.parse(Buffer.from(p, "base64url"));
  return c.exp && c.exp < Date.now() / 1000 ? null : c;
};
const ENV = {
  TEST_LOCAL: "1",
  NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${PORT}`,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: sign({ role: "anon", iss: "local" }),
  SUPABASE_SERVICE_ROLE_KEY: sign({ role: "service_role", iss: "local" }),
  EDOME_ADMIN_EMAILS: "e2e-equipe@example.com",
  EDOME_PAYOUT_IBAN: "CH9300762011623852957", // IBAN d'exemple public, jamais un vrai compte
  EDOME_PAYOUT_HOLDER: "E-Dome (exemple)",
  EDOME_BILLING_POSTCODE: "2000",
  EDOME_BILLING_TOWN: "Neuchâtel",
  LEAD_IP_SALT: "local-sans-valeur-0123456789abcdef",
  CRON_SECRET: "local-cron-sans-valeur-0123456789",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3002",
  RESEND_API_KEY: "local-sans-valeur", // détournée par mail-catcher.mjs : rien ne part
  EDOME_EMAIL_FROM: "E-Dome <local@example.com>",
  NODE_OPTIONS: `--import=${new URL("./mail-catcher.mjs", import.meta.url).href.replaceAll("'", "%27")}`,
  ANTHROPIC_API_KEY: "", // pas d'IA
};
if (process.argv[2] === "--env") {
  for (const [k, v] of Object.entries(ENV)) console.log(`export ${k}='${v}'`);
  process.exit(0);
}
if (!process.argv[2]) {
  console.log("Usage : node scripts/local-supabase.mjs <dossier où PGlite est installé> | --env");
  process.exit(1);
}

const db = await openDb(process.argv[2]);
for (const f of SQL_FILES) await runSql(db, f);

/* ── Le plan de la base ─────────────────────────────────────────────────── */
const cols = {}, uniques = {};
for (const r of (await db.query("select table_name t, column_name c from information_schema.columns where table_schema='public'")).rows) (cols[r.t] ??= new Set()).add(r.c);
const keys = (await db.query(`select c.conname name, c.contype kind, t.relname t, f.relname f,
  (select array_agg(a.attname::text order by x.o) from unnest(c.conkey) with ordinality x(n,o) join pg_attribute a on a.attrelid=c.conrelid and a.attnum=x.n) tc,
  (select array_agg(a.attname::text order by x.o) from unnest(c.confkey) with ordinality x(n,o) join pg_attribute a on a.attrelid=c.confrelid and a.attnum=x.n) fc
  from pg_constraint c join pg_class t on t.oid=c.conrelid left join pg_class f on f.oid=c.confrelid
  where c.connamespace='public'::regnamespace and c.contype in ('f','p','u')`)).rows;
const fks = keys.filter((k) => k.kind === "f" && cols[k.f]);
for (const k of keys) if (k.kind !== "f") (uniques[k.t] ??= []).push({ pk: k.kind === "p", cols: k.tc });
const isUnique = (t, c) => (uniques[t] ?? []).some((u) => [...u.cols].sort().join() === [...c].sort().join());
const pkOf = (t) => (uniques[t] ?? []).find((u) => u.pk)?.cols ?? [];

class Api extends Error {
  constructor(status, code, message) { super(message); Object.assign(this, { status, code }); }
}
const id = (s) => {
  if (!/^[a-z_][a-z0-9_]*$/i.test(s)) throw new Api(400, "PGRST100", `nom illisible : ${s}`);
  return `"${s}"`;
};
const lit = (v) => `'${String(v).replaceAll("'", "''")}'`;

/* Découpe au premier niveau : ni dans (…), ni dans "…". */
function split(s) {
  const out = [];
  let cur = "", depth = 0, q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q && c === "\\") { cur += c + s[++i]; continue; }
    if (c === '"') q = !q;
    if (!q && "({".includes(c)) depth++;
    if (!q && ")}".includes(c)) depth--;
    if (!q && !depth && c === ",") { out.push(cur); cur = ""; } else cur += c;
  }
  if (cur.trim()) out.push(cur);
  return out.map((x) => x.trim());
}
const unq = (v) => (/^".*"$/s.test(v) ? v.slice(1, -1).replace(/\\(.)/g, "$1") : v);

/* ── Filtres, tri, colonnes ─────────────────────────────────────────────── */
function column(a, name) {
  const parts = name.split(/(->>|->)/);
  return `${a}.${id(parts[0])}` + parts.slice(1).map((p, i) => (i % 2 ? (/^\d+$/.test(p) ? p : lit(p)) : p)).join("");
}
const SIMPLE = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", cs: "@>", cd: "<@", ov: "&&" };
function cond(a, name, expr) {
  let e = expr, not = false;
  if (e.startsWith("not.")) { not = true; e = e.slice(4); }
  const op = e.slice(0, e.indexOf(".")), v = e.slice(e.indexOf(".") + 1), c = column(a, name);
  let sql;
  if (SIMPLE[op]) sql = `${c} ${SIMPLE[op]} ${lit(v)}`;
  else if (op === "like" || op === "ilike") sql = `${c} ${op} ${lit(v.replaceAll("*", "%"))}`;
  else if (op === "is" && /^(null|true|false|unknown)$/i.test(v)) sql = `${c} is ${v}`;
  else if (op === "in") {
    const l = split(v.slice(1, -1)).map((x) => lit(unq(x)));
    sql = l.length ? `${c} in (${l})` : "false";
  } else throw new Api(400, "PGRST100", `filtre non couvert : ${name}=${expr}`);
  return not ? `not (${sql})` : sql;
}
function logic(a, kind, list) {
  const parts = split(list.slice(1, -1)).map((p) => {
    const m = p.match(/^(not\.)?(and|or)(\(.*\))$/s);
    if (m) return `${m[1] ? "not " : ""}(${logic(a, m[2], m[3])})`;
    const dot = p.indexOf("."), head = p.slice(0, dot), expr = p.slice(dot + 1);
    const o = expr.match(/^((?:not\.)?[a-z]+\.)(.*)$/s);
    return cond(a, head, /\bin\.$/.test(o[1]) ? expr : o[1] + unq(o[2]));
  });
  return parts.join(` ${kind} `) || "true";
}
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);
/* Sépare les paramètres d'une table de ceux de ses jointures. */
function scope(params) {
  const own = [], sub = {};
  for (const [k, v] of params) {
    const m = k.match(/^([a-z_]+)\.(.+)$/i);
    if (m && m[1] !== "not") (sub[m[1]] ??= []).push([m[2], v]);
    else own.push([k, v]);
  }
  return { own, sub };
}
const where = (a, own) => own.filter(([k]) => !RESERVED.has(k)).map(([k, v]) => (
  /^(not\.)?(or|and)$/.test(k) ? `${k.startsWith("not.") ? "not " : ""}(${logic(a, k.replace("not.", ""), v)})` : cond(a, k, v)
));
const get = (own, k) => own.find(([n]) => n === k)?.[1];
function tail(a, own, cap) {
  const o = get(own, "order");
  const by = o ? ` order by ${o.split(",").map((x) => {
    const [c, ...f] = x.split(".");
    return `${column(a, c)}${f.includes("desc") ? " desc" : ""}${f.includes("nullslast") ? " nulls last" : f.includes("nullsfirst") ? " nulls first" : ""}`;
  })}` : "";
  const l = get(own, "limit") == null ? cap : Math.min(Number(get(own, "limit")), cap ?? Infinity);
  return `${by}${l == null ? "" : ` limit ${Number(l)}`} offset ${Number(get(own, "offset") ?? 0)}`;
}

function relation(table, target, hint) {
  const c = [];
  for (const k of fks) {
    const named = !hint || k.name === hint || k.tc.join() === hint;
    if (k.t === table && (k.f === target || k.tc.join() === target) && named) c.push({ to: k.f, one: true, on: k.tc.map((x, i) => [x, k.fc[i]]) });
    if (k.f === table && k.t === target && named) c.push({ to: k.t, one: isUnique(k.t, k.tc), on: k.fc.map((x, i) => [x, k.tc[i]]) });
  }
  if (!c.length) throw new Api(400, "PGRST200", `Could not find a relationship between '${table}' and '${target}' in the schema cache`);
  if (c.length > 1) throw new Api(300, "PGRST201", `Could not embed because more than one relationship was found for '${table}' and '${target}'`);
  return c[0];
}
let seq = 0;
/* Rend les colonnes SQL, les conditions des jointures obligatoires et les colonnes lues. */
function project(table, a, select, sub) {
  const out = [], must = [], used = new Set();
  for (const item of split(select || "*")) {
    const em = item.match(/^(?:(\w+):)?(\w+)((?:!\w+)*)\s*\((.*)\)$/s);
    if (!em) {
      if (item === "*") { out.push(`${a}.*`); used.add("*"); continue; }
      const m = item.match(/^(?:(\w+):)?(\w+(?:->>?\w+)*)(?:::(\w+))?$/);
      if (!m) throw new Api(400, "PGRST100", `colonne illisible : ${item}`);
      used.add(m[2].split("->")[0]);
      out.push(`${column(a, m[2])}${m[3] ? `::${m[3]}` : ""} as ${id(m[1] ?? m[2].split(/->>?/).at(-1))}`);
      continue;
    }
    const [, alias, target, bangs, inner] = em, hints = bangs.split("!").filter(Boolean);
    const rel = relation(table, target, hints.find((h) => h !== "inner" && h !== "left"));
    const b = `t${++seq}`, s = scope(sub[alias ?? target] ?? sub[target] ?? []), p = project(rel.to, b, inner, s.sub);
    rel.on.forEach(([x]) => used.add(x));
    const w = [...rel.on.map(([x, y]) => `${b}.${id(y)} = ${a}.${id(x)}`), ...where(b, s.own), ...p.must].join(" and ");
    const q = `select ${p.out.join(", ") || "1"} from public.${id(rel.to)} ${b} where ${w}`;
    const name = id(alias ?? target);
    out.push(rel.one ? `(select row_to_json(e) from (${q} limit 1) e) as ${name}` : `(select coalesce(json_agg(e), '[]') from (${q}${tail(b, s.own)}) e) as ${name}`);
    if (hints.includes("inner")) must.push(`exists (${q})`);
  }
  return { out, must, used };
}

/* ── Une requête = une transaction, dans la peau de l'appelant ──────────── */
const as = (who, fn) => db.transaction(async (tx) => {
  await tx.exec(`select set_config('request.uid', ${lit(who.sub ?? "")}, true), set_config('request.role', ${lit(who.role)}, true); set local role ${id(who.role)};`);
  return fn(tx);
});
const first = async (tx, sql, params) => (await tx.query(sql, params)).rows[0];

async function rest(req, url, who, body) {
  const path = url.pathname.slice("/rest/v1/".length), prefer = String(req.headers.prefer ?? ""), one = String(req.headers.accept ?? "").includes("pgrst.object");
  if (path.startsWith("rpc/")) return rpc(path.slice(4), who, req.method === "GET" ? Object.fromEntries(url.searchParams) : JSON.parse(body || "{}"), one);
  if (!cols[path]) throw new Api(404, "PGRST205", `Could not find the table 'public.${path}' in the schema cache`);
  const { own, sub } = scope([...url.searchParams]), T = `public.${id(path)}`, read = req.method === "GET" || req.method === "HEAD";
  const p = project(path, "t0", get(own, "select") ?? "*", sub);
  return as(who, async (tx) => {
    let from = `${T} t0`, cte = "", params = [], conds = [...where("t0", own), ...(read ? p.must : [])], status = 200;
    if (!read) {
      const back = prefer.includes("return=representation");
      const returning = back ? ` returning ${p.used.has("*") ? "t0.*" : [...p.used].map((c) => `t0.${id(c)}`)}` : "";
      const w = conds.length ? ` where ${conds.join(" and ")}` : "";
      const row = body ? JSON.parse(body) : null;
      const names = row ? [...new Set((Array.isArray(row) ? row : [row]).flatMap(Object.keys))] : [];
      for (const n of names) if (!cols[path].has(n)) throw new Api(400, "PGRST204", `Could not find the '${n}' column of '${path}' in the schema cache`);
      let sql;
      if (req.method === "POST") {
        status = 201;
        params = [JSON.stringify(Array.isArray(row) ? row : [row])];
        const list = names.map(id), key = get(own, "on_conflict")?.split(",").map((x) => x.trim()) ?? pkOf(path);
        const skip = prefer.includes("resolution=ignore-duplicates"), merge = prefer.includes("resolution=merge-duplicates");
        const set = list.map((n) => `${n} = excluded.${n}`);
        const conflict = skip ? ` on conflict (${key.map(id)}) do nothing` : merge ? ` on conflict (${key.map(id)}) do update set ${set}` : "";
        sql = `insert into ${T} as t0 (${list}) select ${list} from json_populate_recordset(null::${T}, $1::json)${conflict}${returning}`;
      } else if (req.method === "PATCH") {
        params = [JSON.stringify(row)];
        sql = `update ${T} t0 set ${names.map((n) => `${id(n)} = b.${id(n)}`)} from json_populate_record(null::${T}, $1::json) b${w}${returning}`;
      } else if (req.method === "DELETE") sql = `delete from ${T} t0${w}${returning}`;
      else throw new Api(405, "PGRST117", "méthode non couverte");
      if (!back) { await tx.query(sql, params); return { status: status === 201 ? 201 : 204 }; }
      cte = `with src as (${sql}) `;
      from = "src t0";
      conds = [];
    }
    const w = conds.length ? ` where ${conds.join(" and ")}` : "", off = Number(get(own, "offset") ?? 0);
    let total = "*";
    if (read && prefer.includes("count=exact")) {
      total = Number((await first(tx, `select count(*) n from ${from}${w}`)).n);
      if (off > total) throw new Api(416, "PGRST103", "Requested range not satisfiable");
    }
    const r = await first(tx, `${cte}select coalesce(json_agg(x), '[]')::text j, count(*) n from (select ${p.out.join(", ")} from ${from}${w}${read ? tail("t0", own, 1000) : ""}) x`, params);
    const n = Number(r.n), headers = { "content-range": `${n ? `${off}-${off + n - 1}` : "*"}/${total}` };
    if (!one) return { status, headers, json: req.method === "HEAD" ? "" : r.j };
    if (n !== 1) throw new Api(406, "PGRST116", `The result contains ${n} rows`);
    return { status, headers, json: JSON.stringify(JSON.parse(r.j)[0]) };
  });
}

async function rpc(name, who, args, one) {
  const fns = (await db.query(`select p.proargnames a, p.pronargdefaults d, p.proretset s, t.typtype k, t.typname t,
    (select array_agg(format_type(x, null) order by o) from unnest(p.proargtypes) with ordinality u(x,o)) ty
    from pg_proc p join pg_type t on t.oid=p.prorettype where p.pronamespace='public'::regnamespace and p.proname=$1`, [name])).rows;
  const f = fns.find((x) => {
    const names = (x.a ?? []).slice(0, (x.ty ?? []).length);
    return Object.keys(args).every((k) => names.includes(k)) && Object.keys(args).length >= names.length - x.d;
  });
  if (!f) throw new Api(404, "PGRST202", `Could not find the function public.${name} in the schema cache`);
  const val = (v) => (v === null ? "null" : lit(typeof v === "object" ? JSON.stringify(v) : v));
  const call = `public.${id(name)}(${Object.entries(args).map(([k, v]) => `${id(k)} => ${val(v)}::${f.ty[f.a.indexOf(k)]}`)})`;
  return as(who, async (tx) => {
    if (f.t === "void") { await tx.query(`select ${call}`); return { status: 204 }; }
    const rows = f.s || f.k === "c" || f.t === "record";
    const r = await first(tx, rows ? `select coalesce(json_agg(x), '[]')::text j from ${call} x` : `select to_json(${call})::text j`);
    return { status: 200, json: one && rows ? JSON.stringify(JSON.parse(r.j)[0] ?? null) : (r.j ?? "null") };
  });
}

/* ── Comptes ────────────────────────────────────────────────────────────── */
const refresh = new Map(); // jeton de renouvellement → { id, sid }
const closed = new Set(); // sessions fermées : Supabase les refuse dès l'appel suivant à /user
const pub = (u) => ({
  id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: u.email_confirmed_at, confirmed_at: u.email_confirmed_at,
  created_at: u.created_at, updated_at: u.created_at, banned_until: u.banned_until ?? undefined,
  user_metadata: u.raw_user_meta_data ?? {}, app_metadata: { provider: "email", providers: ["email"], ...u.raw_app_meta_data }, identities: [],
});
const session = (u) => {
  const exp = Math.floor(Date.now() / 1000) + 3600, rt = randomUUID(), sid = randomUUID();
  refresh.set(rt, { id: u.id, sid });
  return {
    access_token: sign({ sub: u.id, role: "authenticated", aud: "authenticated", email: u.email, exp, session_id: sid }),
    token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: rt, user: pub(u),
  };
};
const userBy = async (c, v) => (await db.query(`select * from auth.users where ${c} = $1`, [v])).rows[0];
const bannedNow = (u) => u.banned_until && new Date(u.banned_until) > new Date();
async function mkUser({ email, password, data = {}, app = {} }) {
  if (await userBy("email", email.toLowerCase())) throw new Api(422, "user_already_exists", "User already registered");
  return (await db.query(
    "insert into auth.users(email,password,raw_user_meta_data,raw_app_meta_data,email_confirmed_at) values ($1,$2,$3,$4,now()) returning *",
    [email.toLowerCase(), password, JSON.stringify(data), JSON.stringify(app)],
  )).rows[0];
}
/* Les liens d'e-mail, rendus avec les vrais modèles de supabase/email-templates. */
const links = new Map();
const authMail = (u, type, file, subject, url) => {
  const hash = `pkce_${randomUUID().replaceAll("-", "")}`;
  links.set(hash, { type, id: u.id });
  const html = readFileSync(new URL(`../supabase/email-templates/${file}.html`, import.meta.url), "utf8")
    .replaceAll("{{ .SiteURL }}", ENV.NEXT_PUBLIC_SITE_URL).replaceAll("{{ .TokenHash }}", hash)
    .replaceAll("{{ .RedirectTo }}", encodeURIComponent(url.searchParams.get("redirect_to") ?? ENV.NEXT_PUBLIC_SITE_URL));
  mailbox.push({ to: [u.email], subject, html, text: html.replace(/<[^>]+>/g, " ") });
};
async function auth(req, url, who, body) {
  const path = url.pathname.slice("/auth/v1/".length), b = body ? JSON.parse(body) : {}, j = (o) => ({ status: 200, json: JSON.stringify(o) });
  if (path === "signup") {
    const u = await mkUser(b);
    /* « Confirm email » activé, pour les seules adresses e2e-confirme-*. */
    if (!u.email.startsWith("e2e-confirme-")) return j(session(u));
    await db.query("update auth.users set email_confirmed_at=null where id=$1", [u.id]);
    authMail(u, "email", "confirmation", "Confirmez votre adresse · E-Dome", url);
    return j(pub({ ...u, email_confirmed_at: null }));
  }
  if (path === "verify") {
    const l = links.get(b.token_hash);
    if (!l || l.type !== b.type) throw new Api(403, "otp_expired", "Email link is invalid or has expired");
    links.delete(b.token_hash);
    await db.query("update auth.users set email_confirmed_at=coalesce(email_confirmed_at,now()) where id=$1", [l.id]);
    return j(session(await userBy("id", l.id)));
  }
  if (path === "token") {
    const pw = url.searchParams.get("grant_type") === "password";
    const u = pw ? await userBy("email", String(b.email).toLowerCase()) : await userBy("id", refresh.get(b.refresh_token)?.id ?? randomUUID());
    if (!u || (pw && u.password !== b.password)) throw new Api(400, pw ? "invalid_credentials" : "refresh_token_not_found", "Invalid login credentials");
    if (pw && !u.email_confirmed_at) throw new Api(400, "email_not_confirmed", "Email not confirmed");
    if (bannedNow(u)) throw new Api(400, "user_banned", "User is banned");
    return j(session(u));
  }
  if (path === "settings") return j({ mailer_autoconfirm: true, external: { email: true } });
  if (path === "recover") {
    const u = await userBy("email", String(b.email).toLowerCase());
    if (u) authMail(u, "recovery", "recovery", "Votre nouveau mot de passe · E-Dome", url);
    return j({});
  }
  if (path === "logout") {
    const scope = url.searchParams.get("scope") ?? "global";
    for (const [rt, s] of refresh) {
      if (s.id !== who.sub || (scope === "others") === (s.sid === who.session_id) && scope !== "global") continue;
      refresh.delete(rt);
      closed.add(s.sid);
    }
    return { status: 204 };
  }
  if (path === "user") {
    if (closed.has(who.session_id)) throw new Api(403, "session_not_found", "Session from session_id claim in JWT does not exist");
    let u = who.sub && (await userBy("id", who.sub));
    if (!u) throw new Api(403, "user_not_found", "User from sub claim in JWT does not exist");
    if (req.method === "PUT") {
      u = (await db.query(
        "update auth.users set password=coalesce($2,password), raw_user_meta_data=raw_user_meta_data||$3::jsonb where id=$1 returning *",
        [u.id, b.password ?? null, JSON.stringify(b.data ?? {})],
      )).rows[0];
    }
    return j(pub(u));
  }
  if (path.startsWith("admin/users")) {
    if (who.role !== "service_role") throw new Api(403, "not_admin", "User not allowed");
    const uid = path.split("/")[2];
    if (!uid && req.method === "POST") return j(pub(await mkUser({ email: b.email, password: b.password, data: b.user_metadata, app: b.app_metadata })));
    if (!uid) {
      const n = Number(url.searchParams.get("per_page") || 50), p = Number(url.searchParams.get("page") || 1);
      return j({ users: (await db.query("select * from auth.users order by created_at desc limit $1 offset $2", [n, (p - 1) * n])).rows.map(pub), aud: "authenticated" });
    }
    let u = await userBy("id", uid);
    if (!u) throw new Api(404, "user_not_found", "User not found");
    if (req.method === "DELETE") { await db.query("delete from auth.users where id=$1", [uid]); return j({}); }
    if (req.method === "PUT") {
      const ban = b.ban_duration === undefined ? u.banned_until : b.ban_duration === "none" ? null : new Date(Date.now() + parseFloat(b.ban_duration) * 3_600_000);
      u = (await db.query(
        "update auth.users set email=coalesce($2,email), password=coalesce($3,password), raw_user_meta_data=raw_user_meta_data||$4::jsonb, raw_app_meta_data=raw_app_meta_data||$5::jsonb, banned_until=$6 where id=$1 returning *",
        [uid, b.email ?? null, b.password ?? null, JSON.stringify(b.user_metadata ?? {}), JSON.stringify(b.app_metadata ?? {}), ban],
      )).rows[0];
    }
    return j(pub(u));
  }
  throw new Api(404, "not_found", `comptes, non couvert : ${path}`);
}

/* ── Fichiers ───────────────────────────────────────────────────────────── */
const files = new Map();
const bucketOf = async (key) => (await db.query("select * from storage.buckets where id=$1", [key.split("/")[0]])).rows[0];
async function storage(req, url, who, body) {
  const path = decodeURIComponent(url.pathname.slice("/storage/v1/".length)), admin = who.role === "service_role", j = (o) => ({ status: 200, json: JSON.stringify(o) });
  const refuse = () => { throw new Api(403, "Unauthorized", "new row violates row-level security policy"); };
  let m;
  if ((m = path.match(/^object\/upload\/sign\/(.+)$/))) {
    if (req.method === "POST") return admin ? j({ url: `/object/upload/sign/${m[1]}?token=${sign({ up: m[1] })}` }) : refuse();
    if (verify(url.searchParams.get("token"))?.up !== m[1]) refuse();
    let data = body, type = req.headers["content-type"] ?? "";
    if (type.startsWith("multipart/")) {
      const f = [...(await new Response(body, { headers: { "content-type": type } }).formData()).values()].find((x) => typeof x !== "string");
      type = f.type;
      data = Buffer.from(await f.arrayBuffer());
    }
    const bucket = await bucketOf(m[1]);
    if (!bucket) throw new Api(404, "Bucket not found", "Bucket not found");
    if (bucket.allowed_mime_types && !bucket.allowed_mime_types.includes(type)) throw new Api(415, "invalid_mime_type", `mime type ${type} is not supported`);
    if (bucket.file_size_limit && data.length > Number(bucket.file_size_limit)) throw new Api(413, "Payload too large", "The object exceeded the maximum allowed size");
    files.set(m[1], { data, type });
    return j({ Key: m[1] });
  }
  if ((m = path.match(/^object\/list\/(.+)$/))) {
    if (!admin) return j([]);
    const pre = `${m[1]}/${JSON.parse(body).prefix}/`;
    return j([...files.keys()].filter((k) => k.startsWith(pre)).map((k) => ({ name: k.slice(pre.length), id: k })));
  }
  if ((m = path.match(/^object\/sign\/(.+)$/))) {
    if (req.method === "POST") return admin && files.has(m[1]) ? j({ signedURL: `/object/sign/${m[1]}?token=${sign({ dl: m[1], exp: Math.floor(Date.now() / 1000) + JSON.parse(body).expiresIn })}` }) : refuse();
    if (verify(url.searchParams.get("token"))?.dl !== m[1]) refuse();
  } else if ((m = path.match(/^object\/public\/(.+)$/))) {
    if (!(await bucketOf(m[1]))?.public) refuse();
  } else if (req.method === "DELETE" && (m = path.match(/^object\/(.+)$/))) {
    if (!admin) refuse();
    for (const k of JSON.parse(body).prefixes) files.delete(`${m[1]}/${k}`);
    return j([]);
  } else refuse();
  const f = files.get(m[1]);
  if (!f) throw new Api(404, "not_found", "Object not found");
  return { status: 200, headers: { "content-type": f.type }, json: f.data };
}

/* ── Temps réel : les tables publiées, filtrées par la RLS de chacun ────── */
const sockets = new Set();
const live = (await db.query("select tablename t from pg_publication_tables where pubname='supabase_realtime' and schemaname='public'")).rows.map((r) => r.t);
await db.exec(`create function public.local_notify() returns trigger language plpgsql security definer as $$
  begin perform pg_notify('local', json_build_object('t', tg_table_name, 'op', tg_op, 'id', new.id)::text); return null; end $$;
${live.map((t) => `create trigger zz_local after insert or update on public.${t} for each row execute function public.local_notify();`).join("\n")}`);
async function broadcast({ t, op, id: rowId }) {
  for (const s of [...sockets]) for (const ch of s.channels.values()) {
    const hit = ch.subs.filter((x) => x.table === t && (x.event === "*" || x.event === op));
    if (!hit.length) continue;
    const row = await as(ch.who, (tx) => first(tx, `select row_to_json(x) r from public.${id(t)} x where id = $1`, [rowId])).then((x) => x?.r, () => null);
    if (!row) continue;
    const ids = hit.filter((x) => { const f = x.filter?.match(/^(\w+)=eq\.(.*)$/); return !f || String(row[f[1]]) === f[2]; }).map((x) => x.id);
    if (!ids.length) continue;
    const data = { schema: "public", table: t, type: op, commit_timestamp: new Date().toISOString(), columns: Object.keys(row).map((name) => ({ name, type: "text" })), record: row, old_record: {}, errors: null };
    s.send([null, null, ch.topic, "postgres_changes", { ids, data }]);
  }
}
/* Hors de la transaction qui notifie : PGlite n'a qu'une connexion. */
await db.listen("local", (raw) => setTimeout(() => void broadcast(JSON.parse(raw)), 20));

function upgrade(req, sock) {
  const accept = createHash("sha1").update(`${req.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64");
  sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const s = {
    channels: new Map(),
    send(msg) {
      const d = Buffer.from(JSON.stringify(msg));
      if (sock.destroyed || d.length > 65535) return;
      sock.write(Buffer.concat([d.length < 126 ? Buffer.from([0x81, d.length]) : Buffer.from([0x81, 126, d.length >> 8, d.length & 255]), d]));
    },
  };
  sockets.add(s);
  let buf = Buffer.alloc(0);
  const end = () => sockets.delete(s);
  sock.on("close", end).on("error", end).on("data", (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 6) {
      let len = buf[1] & 127, at = 2;
      if (len === 126) { len = buf.readUInt16BE(2); at = 4; }
      if (buf.length < at + 4 + len) return;
      const mask = buf.subarray(at, at + 4), data = Buffer.from(buf.subarray(at + 4, at + 4 + len)).map((b, i) => b ^ mask[i % 4]), op = buf[0] & 15;
      buf = buf.subarray(at + 4 + len);
      if (op === 8) { sock.end(); return; }
      if (op !== 1) continue;
      const [jr, ref, topic, event, payload] = JSON.parse(Buffer.from(data).toString());
      const ok = (response = {}) => s.send([jr, ref, topic, "phx_reply", { status: "ok", response }]);
      if (event === "phx_join") {
        const subs = (payload.config?.postgres_changes ?? []).map((x) => ({ ...x, id: ++seq }));
        s.channels.set(topic, { topic, subs, who: verify(payload.access_token) ?? { role: "anon" } });
        ok({ postgres_changes: subs });
        s.send([jr, null, topic, "system", { extension: "postgres_changes", status: "ok", message: "Subscribed to PostgreSQL", channel: topic }]);
      } else if (event === "access_token") {
        const c = s.channels.get(topic);
        if (c) c.who = verify(payload.access_token) ?? c.who;
      } else {
        if (event === "phx_leave") s.channels.delete(topic);
        ok();
      }
    }
  });
}

/* ── Le courrier : ce qui serait parti par Resend ───────────────────────── */
const mailbox = [];

/* ── Le serveur ─────────────────────────────────────────────────────────── */
const STATUS = { 42501: 403, 23505: 409, 23503: 409, "42P01": 404 };
createServer(async (req, res) => {
  const cors = {
    "access-control-allow-origin": req.headers.origin ?? "*",
    "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*",
    "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, HEAD",
    "access-control-expose-headers": "content-range",
  };
  if (req.method === "OPTIONS") return res.writeHead(204, cors).end();
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`), chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  if (url.pathname === "/courrier") {
    if (req.method === "POST") mailbox.push(JSON.parse(body.toString()));
    return res.writeHead(200, { ...cors, "content-type": "application/json" }).end(JSON.stringify(req.method === "POST" ? { id: randomUUID() } : mailbox));
  }
  try {
    const bearer = req.headers.authorization?.replace(/^Bearer /i, "") ?? req.headers.apikey;
    const who = bearer ? verify(bearer) : { role: "anon" };
    if (!who) throw new Api(401, "PGRST301", "JWT invalide ou expiré");
    const run = url.pathname.startsWith("/rest/v1/") ? rest : url.pathname.startsWith("/auth/v1/") ? auth : url.pathname.startsWith("/storage/v1/") ? storage : null;
    if (!run) throw new Api(404, "not_found", url.pathname);
    const r = await run(req, url, who, run === storage ? body : body.toString());
    res.writeHead(r.status, { ...cors, ...(r.json == null ? {} : { "content-type": "application/json" }), ...r.headers }).end(r.json ?? "");
  } catch (e) {
    const status = e.status ?? STATUS[e.code] ?? (e.code ? 400 : 500);
    console.log(`${status} ${req.method} ${decodeURIComponent(url.pathname + url.search).slice(0, 500)} — ${e.code ?? ""} ${e.message}`);
    res.writeHead(status, { ...cors, "content-type": "application/json" }).end(JSON.stringify({ code: e.code ?? "XX000", error_code: e.code, message: e.message, msg: e.message, details: e.detail ?? null, hint: e.hint ?? null }));
  }
}).on("upgrade", upgrade).listen(PORT, "127.0.0.1", () => console.log(`Supabase de poche prêt sur http://127.0.0.1:${PORT} (${Object.keys(cols).length} tables, en mémoire)`));
