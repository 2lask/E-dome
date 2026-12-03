import "server-only";
import { createClient } from "./server";
import type { CommissionTerms } from "../commission";
import type { TransactionType } from "../types";

/* ── Récapitulatif d'un accord d'apport (serveur uniquement) ─────────────────
   Tout est lu sous la SESSION de la personne : la RLS d'`apport_links` (009)
   ne montre un lien qu'à son apporteur et au propriétaire du bien. Personne
   d'autre n'obtient de ligne → « introuvable ».

   Les leads, SANS donnée de l'acheteur :
   · apporteur → fonction `my_apport_leads` (migration 010) ; base sans 010 :
     lecture directe restreinte aux mêmes colonnes (politique 009) ;
   · propriétaire → ses demandes de ce lien, mêmes colonnes seulement. */

export interface AccordLead {
  id: string;
  createdAt: string;
  status: string;
  closedAt: string | null;
  salePrice: number | null;
  terms: CommissionTerms | null;
}

export interface Accord {
  viewer: "apporteur" | "proprietaire";
  linkId: string;
  code: string;
  linkCreatedAt: string;
  property: { id: string; title: string; city: string; postalCode: string | null; price: number; transactionType: TransactionType } | null;
  apporteurName: string | null;
  ownerName: string | null;
  current: (CommissionTerms & { acceptedAt: string | null; active: boolean }) | null;
  leads: AccordLead[];
  /** La lecture des leads a échoué (base indisponible) : ne pas dire « aucun ». */
  leadsFailed: boolean;
}

const SAFE = "id, property_id, status, created_at, closed_at, sale_price, commission_kind, commission_amount_chf, commission_rate_pct, commission_due_on";
type LeadDb = {
  id: string; property_id: string; status: string; created_at: string; closed_at: string | null; sale_price: number | string | null;
  commission_kind: string | null; commission_amount_chf: number | string | null; commission_rate_pct: number | string | null; commission_due_on: string | null;
};
const n = (v: number | string | null | undefined) => (v === null || v === undefined || v === "" ? null : Number(v));
const toLead = (r: LeadDb): AccordLead => ({
  id: r.id,
  createdAt: r.created_at,
  status: r.status,
  closedAt: r.closed_at ?? null,
  salePrice: n(r.sale_price),
  terms: r.commission_kind
    ? {
        kind: r.commission_kind === "pourcentage" ? "pourcentage" : "fixe",
        amountChf: n(r.commission_amount_chf),
        ratePct: n(r.commission_rate_pct),
        dueOn: r.commission_due_on === "acceptation" ? "acceptation" : "conclusion",
      }
    : null,
});

type Person = { first_name: string | null; last_name: string | null } | null;
const nameOf = (p: Person | Person[]) => {
  const x = Array.isArray(p) ? p[0] : p;
  return x ? `${x.first_name ?? ""} ${x.last_name ?? ""}`.trim() || null : null;
};

/** `null` : non connecté, lien inexistant, ou ni apporteur ni propriétaire. */
export async function loadAccord(linkId: string): Promise<Accord | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(linkId)) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: link, error } = await supabase
    .from("apport_links")
    .select("id, code, created_at, apporteur_id, property_id, apporteur:profiles!apporteur_id ( first_name, last_name )")
    .eq("id", linkId)
    .maybeSingle();
  if (error || !link) return null;

  /* Le bien : lecture publique. Colonnes suisses (013) si elles existent. */
  type PropDb = { id: string; title: string; city: string; price: number; transaction_type: string; host_id: string; postal_code?: string | null; host: Person | Person[] };
  const propCols = "id, title, city, price, transaction_type, host_id, host:profiles!host_id ( first_name, last_name )";
  let propRes = await supabase.from("properties").select(`${propCols}, postal_code`).eq("id", link.property_id).maybeSingle();
  if (propRes.error) propRes = await supabase.from("properties").select(propCols).eq("id", link.property_id).maybeSingle();
  const prop = (propRes.data ?? null) as unknown as PropDb | null;

  const isApporteur = link.apporteur_id === user.id;
  const isOwner = !!prop && prop.host_id === user.id;
  /* La RLS l'assure déjà ; on le revérifie côté serveur. */
  if (!isApporteur && !isOwner) return null;

  /* Les conditions EN VIGUEUR (commission active), avec la date d'acceptation. */
  let current: Accord["current"] = null;
  const prime = await supabase
    .from("primes")
    .select("amount_chf, commission_kind, rate_pct, due_on, terms_accepted_at, active, created_at")
    .eq("property_id", link.property_id)
    .order("active", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!prime.error && prime.data) {
    const p = prime.data as { amount_chf: number | null; commission_kind: string | null; rate_pct: number | null; due_on: string | null; terms_accepted_at: string | null; active: boolean };
    current = {
      kind: p.commission_kind === "pourcentage" ? "pourcentage" : "fixe",
      amountChf: n(p.amount_chf),
      ratePct: n(p.rate_pct),
      dueOn: p.due_on === "conclusion" ? "conclusion" : "acceptation",
      acceptedAt: p.terms_accepted_at ?? null,
      active: !!p.active,
    };
  }

  let rows: LeadDb[] = [];
  let leadsFailed = false;
  if (isApporteur) {
    const rpc = await supabase.rpc("my_apport_leads");
    if (!rpc.error) rows = ((rpc.data ?? []) as LeadDb[]).filter((r) => r.property_id === link.property_id);
    else {
      const direct = await supabase.from("inquiries").select(SAFE).eq("apporteur_id", user.id).eq("property_id", link.property_id).limit(500);
      if (direct.error) leadsFailed = true;
      else rows = (direct.data ?? []) as unknown as LeadDb[];
    }
  } else {
    const own = await supabase.from("inquiries").select(SAFE).eq("link_id", link.id).eq("seller_id", user.id).limit(500);
    if (own.error) leadsFailed = true;
    else rows = (own.data ?? []) as unknown as LeadDb[];
  }

  return {
    viewer: isApporteur ? "apporteur" : "proprietaire",
    linkId: link.id as string,
    code: link.code as string,
    linkCreatedAt: link.created_at as string,
    property: prop
      ? { id: prop.id, title: prop.title, city: prop.city, postalCode: prop.postal_code ?? null, price: Number(prop.price), transactionType: prop.transaction_type as TransactionType }
      : null,
    apporteurName: nameOf(link.apporteur as unknown as Person),
    ownerName: prop ? nameOf(prop.host) : null,
    current,
    leads: rows.map(toLead).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    leadsFailed,
  };
}
