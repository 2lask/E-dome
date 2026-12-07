"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAction } from "@/lib/use-action";
import { useRouter } from "next/navigation";
import {
  ImagePlus, Loader2, X, ArrowLeft, Star, Sparkles, Check, Circle, AlertCircle, Clapperboard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/ui/page-header";
import { ListingCard } from "@/components/listing/listing-card";
import { StickyGlass } from "@/components/listing/sticky-glass";
import { uploadPropertyImage, uploadPropertyVideo } from "@/lib/image-upload";
import { createMyProperty, updateMyProperty } from "@/lib/supabase/property-actions";
import { setMyPrime, liftMyPrime } from "@/lib/supabase/prime-actions";
import { repriseOf, type MyProperty } from "@/lib/my-property";
import { CommissionEditor } from "@/components/commission/commission-editor";
import { defaultTerms, estimateChf, validateTerms, type CommissionTerms } from "@/lib/commission";
import { npaError, propertySanity } from "@/lib/property-sanity";
import { NativeSelect } from "@/components/ui/native-select";
import { ROOM_OPTIONS, STATUS_LABEL, formatRooms, isValidNpa, parseRooms, roomsNumber, type ListingStatus } from "@/lib/swiss-listing";
import { publierObligations } from "@/content/publier-obligations";
import { AI_OPEN_EVENT } from "@/lib/nav";
import { formatNumber } from "@/lib/format";
import type { PropertyType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { InlineAuth } from "@/components/auth/inline-auth";
import { browserSession, forgetIntent } from "@/lib/auth-intent";

/* ── Publier / modifier un bien (REBUILD.md §6) ──────────────────────────────

   UNE page, cinq sections, un aperçu en direct. Retiré par rapport à l'ancien
   tunnel : les options payantes fictives (photographe, visite 3D), le DPE
   (étiquette française — la Suisse utilise le CECB), les valeurs par défaut
   qui passaient pour des faits, la courte durée (autre métier, sans prime).
   Ajouté : de vraies photos (stockage), la prime dès la publication, le
   copilote pour rédiger, un score de qualité. Format suisse (migration 013) :
   pièces au demi près, NPA, étage, disponibilité, loyer NET et charges
   mensuelles pour une location, statut de l'annonce en modification. Sans la
   migration, le serveur range ces valeurs dans `analytics.suisse` : le
   formulaire est le même avant et après.

   Visiteur (`signedIn` faux) : tout le formulaire est ouvert, en brouillon
   local. Les photos et la vidéo restent SUR L'APPAREIL (aperçu local, aucun
   envoi : le stockage exige un compte). Au clic sur « Publier le bien »,
   après la validation, l'inscription intégrée s'ouvre ; la session ouverte,
   les fichiers sont envoyés puis l'annonce publiée, sans autre clic. Si
   l'e-mail doit d'abord être confirmé, le brouillon (texte) est gardé et le
   lien ramène sur /publier?reprendre=1. */

type Tx = "vente" | "location-lt";

const TYPES: { v: PropertyType; label: string }[] = [
  { v: "appartement", label: "Appartement" },
  { v: "maison", label: "Maison" },
  { v: "villa", label: "Villa" },
  { v: "chalet", label: "Chalet" },
  { v: "studio", label: "Studio" },
  { v: "penthouse", label: "Attique" },
  { v: "terrain", label: "Terrain" },
  { v: "commercial", label: "Commercial" },
  { v: "bureau", label: "Bureau" },
];

const AMENITIES = [
  "Balcon", "Terrasse", "Jardin", "Parking", "Garage", "Ascenseur", "Cave", "Vue lac", "Vue montagne",
  "Cheminée", "Lave-vaisselle", "Lave-linge", "Accès PMR", "Meublé", "Piscine", "Pompe à chaleur",
];

const MAX_PHOTOS = 15;
const DRAFT_KEY = "edome_publish_v2";

interface Photo {
  key: string;
  url?: string;
  /** Aperçu local pendant l'envoi (ou en attente du compte). */
  preview?: string;
  /** Visiteur : le fichier, envoyé au stockage une fois le compte ouvert. */
  file?: File;
  status: "local" | "uploading" | "done" | "error";
  error?: string;
}

interface Draft {
  tx: Tx;
  type: PropertyType | "";
  city: string;
  address: string;
  price: string;
  area: string;
  bedrooms: string;
  bathrooms: string;
  title: string;
  description: string;
  amenities: string[];
  charges: string;
  primeOn: boolean;
  /** Commission d'apport (v2). null : conditions par défaut selon le type. */
  commission: CommissionTerms | null;
  /** Reprise de bail : je quitte mon logement et cherche un remplaçant. */
  reprise: boolean;
  availableFrom: string;
  regie: string;
  /* Format suisse. Chaînes vides = non renseigné. */
  rooms: string;
  postalCode: string;
  floor: string;
  monthlyCharges: string;
  listingStatus: ListingStatus;
}

const EMPTY: Draft = {
  tx: "vente", type: "", city: "", address: "", price: "", area: "", bedrooms: "", bathrooms: "",
  title: "", description: "", amenities: [], charges: "", primeOn: true, commission: null,
  reprise: false, availableFrom: "", regie: "",
  rooms: "", postalCode: "", floor: "", monthlyCharges: "", listingStatus: "disponible",
};

/* Étages proposés : sous-sol, rez, puis 1 à 30. */
const FLOORS = [-1, 0, ...Array.from({ length: 30 }, (_, i) => i + 1)];

/* Les trois façons de publier, lisibles par tous. */
const SECTION_TITLES = ["Le bien", "Photos", "Annonce", "Commission", "Publication"];

const MODES = [
  { key: "vente", label: "Je vends" },
  { key: "location", label: "Je loue" },
  { key: "reprise", label: "Je remets mon bail" },
] as const;

const digits = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;


/* Un refus du serveur rédigé pour l'utilisateur (vraisemblance) est montré tel quel. */
const readable = (e?: string) => (e && /^(Vérifiez|La surface)/.test(e) ? e : null);

export function PublishForm({
  initial,
  initialCommission,
  initialMode,
  signedIn = true,
  resumed = false,
}: {
  /** Faux pour un visiteur : brouillon local, compte demandé au moment de publier. */
  signedIn?: boolean;
  /** Retour du lien de confirmation d'e-mail : le brouillon est conservé. */
  resumed?: boolean;
  /** Mode de départ en création (« Remettre son bail » depuis l'accueil). */
  initialMode?: "reprise" | "location";
  /** Mode modification : le bien existant. */
  initial?: MyProperty | null;
  initialCommission?: CommissionTerms | null;
}) {
  const router = useRouter();
  const editing = !!initial;
  const fileRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useAction();
  const [error, setError] = useState("");
  const [attest, setAttest] = useState(editing);
  /* Visiteur → membre dès que la boîte d'inscription ouvre la session. */
  const [member, setMember] = useState(signedIn);
  const [authOpen, setAuthOpen] = useState(false);

  /* Retour de l'e-mail de confirmation : l'intention est consommée et le
     marqueur quitte l'URL (le brouillon, lui, est relu plus bas). */
  useEffect(() => {
    if (!resumed) return;
    forgetIntent(browserSession());
    window.history.replaceState(window.history.state, "", "/publier");
  }, [resumed]);

  const [d, setD] = useState<Draft>(() =>
    initial
      ? {
          tx: initial.transactionType === "location-lt" ? "location-lt" : "vente",
          type: initial.type,
          city: initial.city,
          address: initial.address ?? "",
          price: String(initial.price || ""),
          area: initial.area ? String(initial.area) : "",
          bedrooms: initial.bedrooms ? String(initial.bedrooms) : "",
          bathrooms: initial.bathrooms ? String(initial.bathrooms) : "",
          title: initial.title,
          description: initial.description,
          amenities: initial.amenities,
          charges: initial.analytics?.chargesAnnuelles ? String(initial.analytics.chargesAnnuelles) : "",
          primeOn: !!initialCommission,
          commission: initialCommission ?? null,
          reprise: !!repriseOf(initial),
          availableFrom: repriseOf(initial)?.availableFrom ?? initial.availableFrom ?? "",
          regie: repriseOf(initial)?.regie ?? "",
          rooms: initial.rooms ? String(initial.rooms) : "",
          postalCode: initial.postalCode ?? "",
          floor: initial.floor != null ? String(initial.floor) : "",
          monthlyCharges: initial.monthlyCharges != null ? String(initial.monthlyCharges) : "",
          listingStatus: initial.listingStatus ?? "disponible",
        }
      : initialMode === "reprise"
        ? { ...EMPTY, tx: "location-lt", reprise: true }
        : initialMode === "location"
          ? { ...EMPTY, tx: "location-lt" }
          : EMPTY,
  );
  const [photos, setPhotos] = useState<Photo[]>(() =>
    (initial?.images ?? []).map((url, i) => ({ key: `init-${i}`, url, status: "done" as const })),
  );

  /* Vidéo (une, 50 Mo max) : visite filmée, mise en avant en grand sur l'annonce. */
  const videoRef = useRef<HTMLInputElement>(null);
  const [video, setVideo] = useState<{ url?: string; preview?: string; file?: File; status: "idle" | "local" | "uploading" | "done" | "error"; error?: string }>(
    initial?.videos?.[0] ? { url: initial.videos[0], status: "done" } : { status: "idle" },
  );
  const addVideo = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    if (!member) {
      /* Visiteur : la vidéo attend le compte, sur l'appareil. */
      if (!f.type.startsWith("video/")) { setVideo({ status: "error", error: `« ${f.name} » n'est pas une vidéo.` }); return; }
      if (f.size > 50 * 1024 * 1024) { setVideo({ status: "error", error: "La vidéo dépasse 50 Mo." }); return; }
      setVideo({ status: "local", file: f, preview: URL.createObjectURL(f) });
      return;
    }
    setVideo({ status: "uploading" });
    const res = await uploadPropertyVideo(f);
    setVideo(res.ok ? { url: res.url, status: "done" } : { status: "error", error: res.error });
  };

  /* Brouillon local (création seulement) : on ne perd rien en quittant la page. */
  const restored = useRef(false);
  useEffect(() => {
    if (editing || restored.current) return;
    restored.current = true;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { d: Draft; photos: string[] };
      if (saved?.d) setD({ ...EMPTY, ...saved.d, ...(initialMode === "reprise" ? { tx: "location-lt" as const, reprise: true } : {}) });
      if (Array.isArray(saved?.photos)) setPhotos(saved.photos.map((url, i) => ({ key: `draft-${i}`, url, status: "done" })));
    } catch { /* stockage indisponible : on repart d'un formulaire vide */ }
  }, [editing, initialMode]);
  useEffect(() => {
    if (editing) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ d, photos: photos.filter((p) => p.url).map((p) => p.url) }));
    } catch { /* ignore */ }
  }, [d, photos, editing]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((s) => ({ ...s, [k]: v }));

  /* ── Photos ───────────────────────────────────────────────────────────── */
  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_PHOTOS - photos.length;
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (!member) {
      /* Visiteur : aperçu local, envoi au moment de publier (compte ouvert). */
      setPhotos((p) => [
        ...p,
        ...list.map((f): Photo => f.type.startsWith("image/")
          ? { key: `${f.name}-${f.size}-${Math.random().toString(36).slice(2)}`, preview: URL.createObjectURL(f), file: f, status: "local" }
          : { key: `${f.name}-${Math.random().toString(36).slice(2)}`, status: "error", error: `« ${f.name} » n'est pas une image.` }),
      ]);
      return;
    }
    const pending: Photo[] = list.map((f) => ({
      key: `${f.name}-${f.size}-${Math.random().toString(36).slice(2)}`,
      preview: URL.createObjectURL(f),
      status: "uploading",
    }));
    setPhotos((p) => [...p, ...pending]);
    await Promise.all(
      list.map(async (file, i) => {
        const key = pending[i].key;
        const res = await uploadPropertyImage(file);
        setPhotos((p) =>
          p.map((ph) =>
            ph.key === key
              ? res.ok
                ? { key, url: res.url, preview: ph.preview, status: "done" }
                : { ...ph, status: "error", error: res.error }
              : ph,
          ),
        );
      }),
    );
  };
  const [dragging, setDragging] = useState(false);
  const removePhoto = (key: string) => setPhotos((p) => p.filter((x) => x.key !== key));
  const makeCover = (key: string) => setPhotos((p) => {
    const i = p.findIndex((x) => x.key === key);
    if (i <= 0) return p;
    const next = [...p];
    const [ph] = next.splice(i, 1);
    return [ph, ...next];
  });
  const uploading = photos.some((p) => p.status === "uploading") || video.status === "uploading";
  const photoUrls = photos.filter((p) => p.status === "done" && p.url).map((p) => p.url!);
  /* Pour la qualité et l'avancement : les photos en attente du compte comptent. */
  const photoCount = photos.filter((p) => p.status === "done" || p.status === "local").length;
  const hasLocalFiles = photos.some((p) => p.status === "local") || video.status === "local";

  /* ── Validation + qualité ─────────────────────────────────────────────── */
  const price = digits(d.price);
  const terms = d.commission ?? defaultTerms(d.tx, price);
  const [termsOk, setTermsOk] = useState(editing && !!initialCommission);
  const termsError = d.primeOn ? validateTerms(terms, d.tx, price) : null;
  const errors = useMemo(() => {
    const e: Partial<Record<"type" | "city" | "npa" | "price" | "title" | "prime" | "availableFrom", string>> = {};
    if (d.reprise && !/^\d{4}-\d{2}-\d{2}$/.test(d.availableFrom)) e.availableFrom = "Indiquez la date à laquelle le logement est libre.";
    if (!d.type) e.type = "Choisissez le type de bien.";
    if (d.city.trim().length < 2) e.city = "Indiquez la localité.";
    const npa = npaError(d.postalCode);
    if (npa) e.npa = npa;
    if (price <= 0) e.price = d.tx === "vente" ? "Indiquez le prix de vente." : "Indiquez le loyer mensuel.";
    if (d.title.trim().length < 8) e.title = "Un titre d'au moins 8 caractères.";
    const sanity = propertySanity({
      tx: d.tx, price, area: digits(d.area), bedrooms: digits(d.bedrooms), bathrooms: digits(d.bathrooms),
      rooms: parseRooms(d.rooms), floor: d.floor === "" ? null : Number(d.floor),
      monthlyCharges: d.tx === "location-lt" && d.monthlyCharges ? digits(d.monthlyCharges) : null,
    });
    if (sanity && sanity.field !== "npa" && !e.price) e.price = sanity.message;
    if (d.primeOn && termsError) e.prime = termsError;
    else if (d.primeOn && !termsOk) e.prime = "Acceptez les conditions de la commission (ou désactivez-la).";
    return e;
  }, [d, price, termsError, termsOk]);
  const valid = Object.keys(errors).length === 0;
  /* Les erreurs ne s'affichent qu'après une tentative d'envoi : un formulaire
     vide n'est pas « en erreur », il est à remplir. */
  const [tried, setTried] = useState(false);
  const shown = tried ? errors : {};

  const quality = [
    { ok: photoCount >= 3, label: "Au moins 3 photos" },
    { ok: d.title.trim().length >= 20, label: "Un titre descriptif" },
    { ok: d.description.trim().length >= 250, label: "Une description de 250 caractères" },
    { ok: digits(d.area) > 0, label: "La surface" },
    { ok: video.status === "done" || video.status === "local", label: "Une vidéo (visite filmée)" },
    { ok: d.primeOn && !termsError, label: "Une commission pour les apporteurs" },
  ];
  const qualityScore = quality.filter((q) => q.ok).length;

  /* Avancement par section (bandeau d'étapes) : indicatif, la validation
     reste celle de `errors`. La commission étant facultative, la section 4
     est « faite » tant qu'elle ne contient pas d'erreur. */
  const sectionsDone = [
    !errors.type && !errors.city && !errors.npa && !errors.price && !errors.availableFrom,
    photoCount > 0,
    !errors.title && d.description.trim().length >= 50,
    !errors.prime,
    attest,
  ];
  const doneCount = sectionsDone.filter(Boolean).length;

  const preview: MyProperty = {
    id: initial?.id ?? "apercu",
    title: d.title.trim() || "Titre de votre annonce",
    description: d.description,
    type: (d.type || "appartement") as PropertyType,
    transactionType: d.tx,
    price,
    currency: "CHF",
    city: d.city.trim() || "Localité",
    country: "Suisse",
    images: photoUrls,
    videos: video.status === "done" && video.url ? [video.url] : [],
    bedrooms: digits(d.bedrooms),
    bathrooms: digits(d.bathrooms),
    area: digits(d.area),
    amenities: d.amenities,
    featured: false,
    createdAt: "",
    analytics: d.reprise ? { reprise: true, availableFrom: d.availableFrom, regie: d.regie } : null,
    rooms: parseRooms(d.rooms),
    postalCode: isValidNpa(d.postalCode.trim()) ? d.postalCode.trim() : null,
    floor: d.floor === "" ? null : Number(d.floor),
    availableFrom: d.availableFrom || null,
    monthlyCharges: d.tx === "location-lt" && d.monthlyCharges ? digits(d.monthlyCharges) : null,
    listingStatus: editing ? d.listingStatus : "disponible",
    activePrimeChf: d.primeOn && !termsError ? estimateChf(terms, price) : null,
    commission: d.primeOn && !termsError ? terms : null,
  };

  /* ── Copilote : rédiger l'annonce ─────────────────────────────────────── */
  const askCopilot = () => {
    const facts = [
      d.type && TYPES.find((t) => t.v === d.type)?.label,
      d.city && `à ${isValidNpa(d.postalCode.trim()) ? `${d.postalCode.trim()} ` : ""}${d.city}`,
      parseRooms(d.rooms) && formatRooms(parseRooms(d.rooms)!),
      digits(d.area) && `${digits(d.area)} m²`,
      digits(d.bedrooms) && `${digits(d.bedrooms)} chambres`,
      digits(d.bathrooms) && `${digits(d.bathrooms)} salles d'eau`,
      d.amenities.length && `équipements : ${d.amenities.join(", ")}`,
      price && `${d.tx === "vente" ? "prix" : "loyer net"} ${formatNumber(price)} CHF`,
      d.tx === "location-lt" && digits(d.monthlyCharges) && `charges ${formatNumber(digits(d.monthlyCharges))} CHF par mois`,
    ].filter(Boolean).join(", ");
    window.dispatchEvent(new CustomEvent(AI_OPEN_EVENT, {
      detail: { prompt: `Rédige une annonce immobilière honnête et attrayante (titre de moins de 80 caractères + description de 3 paragraphes) pour : ${d.tx === "vente" ? "vente" : "location"}, ${facts || "bien en Suisse romande"}. N'invente aucun détail que je n'ai pas donné.` },
    }));
  };

  /* ── Envoi ────────────────────────────────────────────────────────────── */
  const submit = () => {
    setError("");
    if (!valid || !attest) {
      setTried(true);
      /* Défilement jusqu'au premier champ à corriger (après le rendu). */
      requestAnimationFrame(() =>
        document.querySelector("[data-field-error]")?.scrollIntoView({ behavior: "smooth", block: "center" }),
      );
      return;
    }
    if (uploading || !d.type) return;
    /* Visiteur : le compte est demandé maintenant, puis la publication reprend. */
    if (!member) {
      setAuthOpen(true);
      return;
    }
    publish();
  };

  /* Les fichiers gardés sur l'appareil par un visiteur, envoyés maintenant
     que le compte existe. Renvoie les URL finales, ou null en cas d'échec. */
  const sendLocalFiles = async (): Promise<{ images: string[]; videos: string[] } | null> => {
    const sent = await Promise.all(
      photos.map(async (ph) => {
        if (ph.status !== "local" || !ph.file) return ph;
        const res = await uploadPropertyImage(ph.file);
        return res.ok
          ? { key: ph.key, url: res.url, preview: ph.preview, status: "done" as const }
          : { ...ph, status: "error" as const, error: res.error };
      }),
    );
    setPhotos(sent);
    let videos = video.status === "done" && video.url ? [video.url] : [];
    if (video.status === "local" && video.file) {
      const res = await uploadPropertyVideo(video.file);
      setVideo(res.ok ? { url: res.url, status: "done" } : { status: "error", error: res.error });
      if (!res.ok) return null;
      videos = [res.url];
    }
    if (sent.some((ph) => ph.status === "error" && ph.file)) return null;
    return { images: sent.filter((ph) => ph.status === "done" && ph.url).map((ph) => ph.url!), videos };
  };

  const publish = () => {
    if (!d.type) return;
    startTransition(async () => {
      const files = hasLocalFiles ? await sendLocalFiles() : { images: photoUrls, videos: video.status === "done" && video.url ? [video.url] : [] };
      if (!files) {
        setError("Certaines photos n'ont pas pu être envoyées : retirez-les ou réessayez, puis publiez.");
        return;
      }
      const input = {
        title: d.title.trim().slice(0, 120),
        description: d.description.trim(),
        type: d.type as PropertyType,
        transactionType: d.tx,
        price,
        currency: "CHF" as const,
        city: d.city.trim(),
        address: d.address.trim() || undefined,
        bedrooms: digits(d.bedrooms),
        bathrooms: digits(d.bathrooms),
        area: digits(d.area),
        images: files.images,
        videos: files.videos,
        amenities: d.amenities,
        analytics: d.reprise
          ? { reprise: true, availableFrom: d.availableFrom, regie: d.regie.trim() || null }
          : d.tx === "vente" && digits(d.charges) ? { chargesAnnuelles: digits(d.charges) } : null,
        rooms: parseRooms(d.rooms),
        postalCode: d.postalCode.trim() || null,
        floor: d.floor === "" ? null : Number(d.floor),
        availableFrom: d.availableFrom || null,
        monthlyCharges: d.tx === "location-lt" && d.monthlyCharges.trim() ? digits(d.monthlyCharges) : null,
        ...(editing ? { listingStatus: d.listingStatus } : {}),
      };
      let id = initial?.id ?? "";
      if (editing && id) {
        const res = await updateMyProperty(id, input);
        if (!res.ok) { setError(readable(res.error) ?? "La modification a échoué. Réessayez."); return; }
      } else {
        const res = await createMyProperty(input);
        if (!res.ok || !res.id) {
          if (res.error === "non-connecte") {
            /* Session expirée : on la rouvre sur place, le formulaire reste. */
            setMember(false);
            setAuthOpen(true);
            return;
          }
          setError(readable(res.error) ?? "La publication a échoué. Réessayez.");
          return;
        }
        id = res.id;
      }
      /* La commission : posée, ajustée ou retirée. */
      if (d.primeOn) {
        const pr = await setMyPrime(id, terms, termsOk);
        if (!pr.ok) { setError(`L'annonce est enregistrée, mais pas la commission : ${pr.error ?? "réessayez depuis Mes biens."}`); return; }
      } else if (initialCommission) {
        await liftMyPrime(id);
      }
      try { if (!editing) localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      router.push(`/explorer/${id}?${editing ? "modifie" : "publie"}=1`);
      router.refresh();
    });
  };

  const obligations = d.reprise ? publierObligations.reprise : publierObligations[d.tx];

  return (
    <div className="mx-auto w-full max-w-6xl">
      <Button type="button" variant="ghost" size="sm" onClick={() => router.back()} className="-ml-3 mb-3 text-muted-foreground hover:text-foreground max-md:h-11">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Retour
      </Button>
      <PageHeader
        className="mb-6"
        title={editing ? "Modifier l'annonce" : "Publier un bien"}
        description={editing
          ? "Les changements sont visibles dès l'enregistrement."
          : "Gratuit, aucun pourcentage sur votre prix. L'aperçu se met à jour pendant que vous écrivez."}
      />

      {resumed && (
        <p role="status" className="mb-6 flex items-start gap-2 rounded-lg border border-leman-border bg-leman-soft px-4 py-3 text-[13px] text-leman-text">
          <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Compte activé. Votre brouillon est conservé : vérifiez-le, ajoutez vos photos si besoin, cochez l&apos;attestation et publiez.
        </p>
      )}
      {!member && !editing && (
        <p className="mb-6 text-[13px] leading-relaxed text-muted-foreground">
          Remplissez tout sans compte : le brouillon reste sur cet appareil. Le compte gratuit n&apos;est demandé qu&apos;au moment de publier.
        </p>
      )}

      {/* Étapes : avancement réel, chaque étape mène à sa section. */}
      <StickyGlass
        className="z-20 mb-6 lg:sticky lg:top-0 lg:-mx-4 lg:mb-5 lg:max-w-[calc(100%-328px)] lg:rounded-b-xl lg:px-4 lg:py-3"
        stuckClassName="shadow-[0_10px_24px_-20px_rgb(15_17_21/0.45)]"
      >
      <nav aria-label="Étapes">
        <div className="mb-2 flex items-baseline justify-between text-[13px]">
          <span className="font-medium">Avancement</span>
          <span className="num text-muted-foreground">{doneCount}/5 étapes</span>
        </div>
        <ol className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {SECTION_TITLES.map((t, i) => (
            <li key={t} className="min-w-0">
              <a
                href={`#sec-${i + 1}`}
                className="group block rounded-md pb-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className={cn("block h-1 rounded-full transition-colors duration-150", sectionsDone[i] ? "bg-leman" : "bg-border")} aria-hidden />
                <span className={cn(
                  "mt-2 flex min-h-11 items-start gap-1.5 text-[12px] leading-tight sm:min-h-0 sm:text-[13px]",
                  sectionsDone[i] ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                )}>
                  <span className="tabular-nums">{i + 1}</span>
                  <span className="hidden truncate sm:inline">{t}</span>
                  <span className="sr-only">{sectionsDone[i] ? " (complété)" : " (à compléter)"}</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      </StickyGlass>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
        <div className="min-w-0 divide-y rounded-xl border bg-card">
          {/* 1 · Le bien ────────────────────────────────────────────────── */}
          <Section n={1} title="Le bien" done={sectionsDone[0]}>
            <div role="radiogroup" aria-label="Vente, location ou reprise de bail" className="grid grid-cols-3 gap-1 rounded-lg bg-subtle p-1">
              {MODES.map((m) => {
                const on = m.key === "reprise" ? d.reprise : m.key === "vente" ? d.tx === "vente" && !d.reprise : d.tx === "location-lt" && !d.reprise;
                return (
                  <button key={m.key} type="button" role="radio" aria-checked={on}
                    onClick={() => setD((s) => ({ ...s, tx: m.key === "vente" ? "vente" : "location-lt", reprise: m.key === "reprise", commission: (m.key === "vente") === (s.tx === "vente") ? s.commission : null }))}
                    className={cn("min-h-11 rounded-md px-1 py-1 text-[13px] leading-tight transition-colors duration-150 md:min-h-9 sm:text-sm", on ? "bg-card font-medium text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground")}>
                    {m.label}
                  </button>
                );
              })}
            </div>
            {d.reprise && (
              <div className="space-y-4 rounded-lg border bg-subtle/40 p-4">
                <p className="text-[13px] leading-relaxed text-secondary-text">
                  Vous quittez votre logement avant la fin du bail ? Présenter un <strong className="font-semibold text-foreground">locataire de remplacement</strong> solvable
                  vous libère (art. 264 CO). Publiez-le ici, partagez le lien, et offrez une prime à qui vous trouve ce remplaçant.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Libre dès le" error={shown.availableFrom}>
                    <Input type="date" value={d.availableFrom} onChange={(e) => set("availableFrom", e.target.value)} />
                  </Field>
                  <Field label="Régie ou gérance" hint="Facultatif — aide les candidats à préparer leur dossier.">
                    <Input value={d.regie} onChange={(e) => set("regie", e.target.value)} placeholder="Ex. Régie du Centre" />
                  </Field>
                </div>
              </div>
            )}

            <Field label="Type de bien" error={shown.type} group>
              <div className="flex flex-wrap gap-2">
                {TYPES.map((t) => (
                  <button key={t.v} type="button" aria-pressed={d.type === t.v} onClick={() => set("type", t.v)}
                    className={cn("h-11 rounded-lg border px-3.5 text-[13px] transition-colors duration-150 md:h-9",
                      d.type === t.v ? "border-leman-border bg-leman-soft font-medium text-leman-text" : "bg-card text-foreground hover:border-border-strong")}>
                    {t.label}
                  </button>
                ))}
              </div>
            </Field>

            <div className="grid gap-4 sm:grid-cols-[140px_minmax(0,1fr)]">
              <Field label="NPA" error={shown.npa} hint="4 chiffres, facultatif.">
                <Input value={d.postalCode} onChange={(e) => set("postalCode", e.target.value.replace(/[^\d]/g, "").slice(0, 4))} inputMode="numeric" placeholder="Ex. 2000"
                  autoComplete="postal-code" aria-invalid={!!shown.npa || undefined} className="tabular-nums" />
              </Field>
              <Field label="Localité" error={shown.city}>
                <Input value={d.city} onChange={(e) => set("city", e.target.value)} placeholder="Ex. Lausanne" autoComplete="address-level2" aria-invalid={!!shown.city || undefined} />
              </Field>
            </div>
            <Field label="Rue" hint="Facultatif — vous pouvez rester vague (« quartier de la gare »).">
              <Input value={d.address} onChange={(e) => set("address", e.target.value)} placeholder="Ex. Avenue de Rumine" />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={d.tx === "vente" ? "Prix de vente" : "Loyer mensuel net"} error={shown.price} hint={d.tx === "vente" ? undefined : "Hors charges : indiquez-les à part."}>
                <Input value={d.price ? formatNumber(digits(d.price)) : ""} onChange={(e) => set("price", e.target.value)} inputMode="numeric" placeholder="0"
                  aria-invalid={!!shown.price || undefined} className="tabular-nums"
                  trailing={<span className="pr-2 text-[13px] text-muted-foreground">CHF</span>} />
              </Field>
              {d.tx === "location-lt" ? (
                <Field label="Charges mensuelles" hint="Facultatif. Acompte de chauffage, eau chaude, frais accessoires.">
                  <Input value={d.monthlyCharges ? formatNumber(digits(d.monthlyCharges)) : ""} onChange={(e) => set("monthlyCharges", e.target.value.replace(/[^\d]/g, "").slice(0, 5))} inputMode="numeric" placeholder="0" className="tabular-nums"
                    trailing={<span className="pr-2 text-[13px] text-muted-foreground">CHF / mois</span>} />
                </Field>
              ) : (
                <Field label="Surface habitable">
                  <Input value={d.area} onChange={(e) => set("area", e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" placeholder="0" className="tabular-nums"
                    trailing={<span className="pr-2 text-[13px] text-muted-foreground">m²</span>} />
                </Field>
              )}
            </div>
            {d.tx === "location-lt" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Surface habitable">
                  <Input value={d.area} onChange={(e) => set("area", e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" placeholder="0" className="tabular-nums"
                    trailing={<span className="pr-2 text-[13px] text-muted-foreground">m²</span>} />
                </Field>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Field label="Pièces">
                <NativeSelect value={d.rooms} onChange={(e) => set("rooms", e.target.value)}>
                  <option value="">—</option>
                  {ROOM_OPTIONS.map((n) => <option key={n} value={String(n)}>{roomsNumber(n)}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Chambres">
                <Input value={d.bedrooms} onChange={(e) => set("bedrooms", e.target.value.replace(/[^\d]/g, "").slice(0, 2))} inputMode="numeric" placeholder="0" />
              </Field>
              <Field label="Salles d'eau">
                <Input value={d.bathrooms} onChange={(e) => set("bathrooms", e.target.value.replace(/[^\d]/g, "").slice(0, 2))} inputMode="numeric" placeholder="0" />
              </Field>
              <Field label="Étage">
                <NativeSelect value={d.floor} onChange={(e) => set("floor", e.target.value)}>
                  <option value="">—</option>
                  {FLOORS.map((n) => <option key={n} value={String(n)}>{n === -1 ? "Sous-sol" : n === 0 ? "Rez" : n}</option>)}
                </NativeSelect>
              </Field>
            </div>
            <p className="-mt-2 text-[12px] text-muted-foreground">Pièces à la suisse, au demi près (ex. 3,5 pièces).</p>

            {!d.reprise && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Disponible dès" hint="Facultatif. Laissez vide si c'est tout de suite ou à convenir.">
                  <Input type="date" value={d.availableFrom} onChange={(e) => set("availableFrom", e.target.value)} />
                </Field>
                {editing && (
                  <Field label="Statut de l'annonce" hint="Réservé, vendu ou loué : l'annonce sort de la recherche par défaut.">
                    <NativeSelect value={d.listingStatus} onChange={(e) => set("listingStatus", e.target.value as ListingStatus)}>
                      {(["disponible", "reserve", d.tx === "vente" ? "vendu" : "loue"] as ListingStatus[]).map((st) => (
                        <option key={st} value={st}>{STATUS_LABEL[st]}</option>
                      ))}
                    </NativeSelect>
                  </Field>
                )}
              </div>
            )}
            {d.reprise && editing && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Statut de l'annonce" hint="Réservé ou loué : l'annonce sort de la recherche par défaut.">
                  <NativeSelect value={d.listingStatus} onChange={(e) => set("listingStatus", e.target.value as ListingStatus)}>
                    {(["disponible", "reserve", "loue"] as ListingStatus[]).map((st) => (
                      <option key={st} value={st}>{STATUS_LABEL[st]}</option>
                    ))}
                  </NativeSelect>
                </Field>
              </div>
            )}
          </Section>

          {/* 2 · Photos ─────────────────────────────────────────────────── */}
          <Section n={2} title="Photos et vidéo" aside={`${photoUrls.length}/${MAX_PHOTOS}`} done={sectionsDone[1]}>
            <p className="-mt-1 text-[13px] text-muted-foreground">La première est la couverture. Lumière du jour, pièces rangées, une photo par pièce.</p>
            {!member && (
              <p className="-mt-2 text-[13px] text-muted-foreground">Vos photos restent sur cet appareil : elles ne sont envoyées qu&apos;au moment de publier.</p>
            )}
            <div
              onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragging(true); } }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
              onDrop={(e) => { e.preventDefault(); setDragging(false); void addFiles(e.dataTransfer.files); }}
              className={cn("grid grid-cols-2 gap-3 rounded-lg sm:grid-cols-3", dragging && "outline-2 outline-offset-4 outline-leman")}>
              {photos.map((ph, i) => (
                <div key={ph.key} className="group relative aspect-[4/3] overflow-hidden rounded-lg border bg-subtle">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ph.url ?? ph.preview} alt="" className={cn("h-full w-full object-cover", ph.status === "uploading" && "opacity-50")} />
                  {ph.status === "uploading" && (
                    <span className="absolute inset-0 flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-foreground" aria-label="Envoi en cours" /></span>
                  )}
                  {ph.status === "error" && (
                    <span className="absolute inset-x-2 bottom-2 rounded-md bg-danger-soft px-2 py-1 text-[12px] text-[var(--danger-text)]">{ph.error}</span>
                  )}
                  {i === 0 && (ph.status === "done" || ph.status === "local") && (
                    <span className="absolute left-2 top-2 rounded-md border bg-card px-1.5 py-0.5 text-[12px] font-medium text-foreground">Couverture</span>
                  )}
                  <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    {i > 0 && (ph.status === "done" || ph.status === "local") && (
                      <button type="button" onClick={() => makeCover(ph.key)} aria-label="Utiliser comme couverture"
                        className="flex h-9 w-9 items-center justify-center rounded-md border bg-card text-foreground hover:bg-subtle sm:h-7 sm:w-7"><Star className="h-3.5 w-3.5" aria-hidden /></button>
                    )}
                    <button type="button" onClick={() => removePhoto(ph.key)} aria-label="Retirer la photo"
                      className="flex h-9 w-9 items-center justify-center rounded-md border bg-card text-foreground hover:bg-subtle sm:h-7 sm:w-7"><X className="h-3.5 w-3.5" aria-hidden /></button>
                  </div>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <button type="button" onClick={() => fileRef.current?.click()}
                  className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-strong bg-card text-[13px] text-muted-foreground transition-colors hover:bg-subtle/50 hover:text-foreground">
                  <ImagePlus className="h-5 w-5" aria-hidden />
                  <span className="font-medium">{dragging ? "Déposez ici" : "Ajouter des photos"}</span>
                  <span className="hidden text-[12px] sm:block">ou glissez-les ici</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden"
              onChange={(e) => { void addFiles(e.target.files); e.target.value = ""; }} />

            <div className="rounded-lg border p-4">
              <div className="flex flex-wrap items-center gap-3">
                <Clapperboard className="h-4 w-4 text-muted-foreground" aria-hidden />
                <div className="min-w-[220px] flex-1">
                  <p className="text-sm font-medium">Vidéo de visite <span className="font-normal text-muted-foreground">(recommandé)</span></p>
                  <p className="mt-0.5 text-[13px] text-muted-foreground">30 à 60 secondes filmées au téléphone, à l&apos;horizontale. Elle passe en grand en haut de l&apos;annonce. MP4 ou MOV, 50 Mo max.</p>
                </div>
                {video.status === "done" || video.status === "local" ? (
                  <Button type="button" size="sm" variant="ghost" className="max-md:h-11" onClick={() => setVideo({ status: "idle" })}><X className="h-4 w-4" aria-hidden /> Retirer</Button>
                ) : (
                  <Button type="button" size="sm" variant="outline" className="max-md:h-11" disabled={video.status === "uploading"} onClick={() => videoRef.current?.click()}>
                    {video.status === "uploading" ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Envoi…</> : "Ajouter une vidéo"}
                  </Button>
                )}
              </div>
              {(video.status === "done" || video.status === "local") && (video.url ?? video.preview) && (
                <video src={video.url ?? video.preview} controls muted playsInline preload="metadata" className="mt-3 aspect-video w-full rounded-lg bg-black object-contain" />
              )}
              {video.status === "error" && <p className="mt-2 text-[12px] text-danger">{video.error}</p>}
              <input ref={videoRef} type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden"
                onChange={(e) => { void addVideo(e.target.files); e.target.value = ""; }} />
            </div>
          </Section>

          {/* 3 · L'annonce ──────────────────────────────────────────────── */}
          <Section n={3} title="L'annonce" done={sectionsDone[2]}>
            <Field label="Titre" error={shown.title} hint={`${d.title.length}/90 — ce que l'on lit en premier.`}>
              <Input value={d.title} maxLength={90} onChange={(e) => set("title", e.target.value)} aria-invalid={!!shown.title || undefined}
                placeholder="Ex. 4,5 pièces lumineux avec balcon, à 5 min de la gare" />
            </Field>
            <Field label="Description" hint={`${d.description.trim().length} caractères${d.description.trim().length < 250 ? " — visez 250 au moins" : ""}`}>
              <Textarea value={d.description} onChange={(e) => set("description", e.target.value)} rows={7} maxLength={5000}
                placeholder="L'agencement, la luminosité, l'état, le quartier, les transports, les charges…" />
            </Field>
            <Button type="button" variant="outline" size="sm" onClick={askCopilot} className="max-md:h-11">
              <Sparkles className="h-4 w-4 text-muted-foreground" aria-hidden /> Rédiger avec le copilote
            </Button>
            <Field label="Équipements" group>
              <div className="flex flex-wrap gap-2">
                {AMENITIES.map((a) => {
                  const on = d.amenities.includes(a);
                  return (
                    <button key={a} type="button" aria-pressed={on}
                      onClick={() => set("amenities", on ? d.amenities.filter((x) => x !== a) : [...d.amenities, a])}
                      className={cn("h-11 rounded-md border px-3 text-[13px] transition-colors duration-150 md:h-8",
                        on ? "border-leman-border bg-leman-soft font-medium text-leman-text" : "bg-card text-secondary-text hover:border-border-strong")}>
                      {a}
                    </button>
                  );
                })}
              </div>
            </Field>
            {d.tx === "vente" && (
              <Field label="Charges annuelles (PPE)" hint="Facultatif. Une information que les acheteurs demandent toujours.">
                <Input value={d.charges ? formatNumber(digits(d.charges)) : ""} onChange={(e) => set("charges", e.target.value)} inputMode="numeric" placeholder="0" className="tabular-nums"
                  trailing={<span className="pr-2 text-[13px] text-muted-foreground">CHF / an</span>} containerClassName="sm:max-w-xs" />
              </Field>
            )}
          </Section>

          {/* 4 · Commission d'apport ────────────────────────────────────── */}
          <Section n={4} title="Commission pour les apporteurs" aside="Recommandé" done={sectionsDone[3] && d.primeOn}>
            <p className="-mt-1 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
              Chaque apporteur reçoit un lien personnel tracé vers votre annonce. S&apos;il vous amène l&apos;{d.reprise ? "repreneur" : d.tx === "vente" ? "acheteur" : "locataire"},
              la commission est calculée et suivie automatiquement. <strong className="font-semibold text-foreground">Sans vente, rien n&apos;est dû.</strong>
            </p>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 md:min-h-0">
              <input type="checkbox" checked={d.primeOn} onChange={(e) => set("primeOn", e.target.checked)} className="h-4.5 w-4.5 accent-[var(--leman)]" />
              <span className="text-sm font-medium">Proposer une commission sur ce bien</span>
            </label>
            {d.primeOn && (
              <div className="rounded-lg border bg-subtle/40 p-4">
                <CommissionEditor tx={d.tx} price={price} value={terms} onChange={(t) => set("commission", t)} accepted={termsOk} onAccept={setTermsOk} />
                {shown.prime && <span data-field-error className="mt-2 block text-[12px] font-medium text-danger">{shown.prime}</span>}
              </div>
            )}
          </Section>

          {/* 5 · Publication ────────────────────────────────────────────── */}
          <Section n={5} title={obligations.title} done={sectionsDone[4]}>
            <ul className="space-y-3.5">
              {obligations.obligations.map((o) => (
                <li key={o.label} className="border-l-2 border-border pl-3.5">
                  <p className="text-[14px] font-medium">{o.label}</p>
                  <p className="mt-0.5 max-w-[65ch] text-[13px] leading-relaxed text-muted-foreground">{o.body}</p>
                </li>
              ))}
            </ul>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-subtle/60 px-4 py-3.5">
              <input type="checkbox" checked={attest} onChange={(e) => setAttest(e.target.checked)} className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-[var(--leman)]" />
              <span className="text-[13px] leading-relaxed">
                J&apos;atteste {d.reprise ? "être le locataire actuel de ce logement" : `être en droit de ${d.tx === "vente" ? "vendre" : "louer"} ce bien`}, que les informations sont exactes, et
                j&apos;accepte les <a href="/conditions" className="text-leman underline underline-offset-2">conditions d&apos;utilisation</a>.
              </span>
            </label>
            {tried && !attest && (
              <span data-field-error className="block text-[12px] font-medium text-danger">
                Cette attestation est nécessaire pour publier.
              </span>
            )}
          </Section>

          {error && (
            <p role="alert" className="flex items-start gap-2 bg-danger-soft px-5 py-3.5 text-[13px] text-[var(--danger-text)] sm:px-7">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {error}
            </p>
          )}

          <InlineAuth
            open={authOpen}
            onOpenChange={setAuthOpen}
            intent={{ kind: "publier" }}
            title="Votre annonce est prête"
            description="Créez votre compte gratuit pour la mettre en ligne : elle est publiée aussitôt, sans rien ressaisir."
            confirmNote={hasLocalFiles ? "Votre texte est gardé sur cet appareil. Les photos et la vidéo, elles, seront à ajouter à nouveau après l'activation." : "Votre brouillon est gardé sur cet appareil."}
            onAuthenticated={() => {
              setMember(true);
              publish();
            }}
          />

          {/* Barre d'action : collante en bas sur bureau, en verre quand elle
              flotte au-dessus du formulaire (v3 §3). */}
          <StickyGlass
            edge="bottom"
            className="flex flex-col gap-3 rounded-b-xl border-b-0 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:sticky lg:bottom-0 lg:z-10 [&:not([data-stuck])]:bg-card"
            stuckClassName="shadow-[0_-10px_24px_-20px_rgb(15_17_21/0.45)]"
          >
            <p className={cn("text-[13px]", !valid && tried ? "text-[var(--danger-text)]" : "text-muted-foreground")}>
              {uploading
                ? "Envoi des photos en cours…"
                : !valid
                  ? `À compléter : ${Object.values(errors)[0]}`
                  : !attest
                    ? "Cochez l'attestation pour publier."
                    : editing ? "Prêt à enregistrer." : !member ? "Prêt : créez votre compte gratuit au clic, l'annonce est ensuite en ligne immédiatement." : "Prêt : votre annonce sera en ligne immédiatement."}
            </p>
            <Button size="lg" onClick={submit} disabled={uploading || isPending} className="shrink-0 sm:min-w-[220px]">
              {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {editing ? "Enregistrer les modifications" : "Publier le bien"}
            </Button>
          </StickyGlass>
        </div>

        {/* ── Aperçu en direct + qualité ─────────────────────────────────── */}
        <aside className="space-y-8 lg:sticky lg:top-6 lg:self-start" aria-label="Aperçu et qualité">
          <div>
            <p className="mb-3 text-[13px] font-medium text-muted-foreground">Aperçu dans l&apos;Explorer</p>
            <div className="pointer-events-none" inert aria-label="Aperçu de l'annonce (non cliquable)">
              <ListingCard p={preview} />
            </div>
          </div>
          <div className="border-t pt-5">
            <div className="flex items-baseline justify-between">
              <p className="text-[15px] font-semibold tracking-[-0.01em]">Qualité de l&apos;annonce</p>
              <span className="num text-[13px] font-medium text-muted-foreground">{qualityScore}/{quality.length}</span>
            </div>
            <div className="mt-3 flex gap-1" aria-hidden>
              {quality.map((q) => (
                <span key={q.label} className={cn("h-1.5 flex-1 rounded-full transition-colors duration-150", q.ok ? "bg-leman" : "bg-subtle")} />
              ))}
            </div>
            <ul className="mt-4 space-y-2">
              {quality.map((q) => (
                <li key={q.label} className={cn("flex items-center gap-2.5 text-[13px]", q.ok ? "text-muted-foreground" : "text-foreground")}>
                  {q.ok
                    ? <Check className="h-4 w-4 shrink-0 text-leman" aria-label="Fait" />
                    : <Circle className="h-4 w-4 shrink-0 text-border-strong" aria-hidden />}
                  {q.label}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[12px] text-muted-foreground">Une annonce complète reçoit plus de demandes.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Section({ n, title, aside, done = false, children }: { n: number; title: string; aside?: string; done?: boolean; children: React.ReactNode }) {
  return (
    <section id={`sec-${n}`} className="scroll-mt-24 px-5 py-6 sm:px-7 sm:py-8" aria-labelledby={`sec-${n}-t`}>
      <div className="mb-5 flex items-baseline gap-3">
        <span className={cn("num w-5 shrink-0 text-[13px] font-medium", done ? "text-leman" : "text-muted-foreground")} aria-hidden>
          {String(n).padStart(2, "0")}
        </span>
        <h2 id={`sec-${n}-t`} className="flex-1 text-[17px] font-semibold leading-snug tracking-[-0.012em] md:text-[18px]">
          {title}
          {done && <Check className="ml-2 inline h-4 w-4 align-[-2px] text-leman" aria-hidden />}
          <span className="sr-only">{done ? " (complété)" : ""}</span>
        </h2>
        {aside && <span className="num text-[13px] text-muted-foreground">{aside}</span>}
      </div>
      <div className="space-y-5 sm:pl-8">{children}</div>
    </section>
  );
}

/* Un champ libellé. `group` : pour un ensemble de boutons (types, équipements)
   — un <label> englobant ferait basculer le premier bouton au moindre clic. */
function Field({
  label, hint, error, group = false, children,
}: { label: string; hint?: string; error?: string; group?: boolean; children: React.ReactNode }) {
  const note = error ? (
    <span data-field-error className="mt-1.5 block text-[12px] font-medium text-danger">{error}</span>
  ) : hint ? (
    <span className="mt-1.5 block text-[12px] text-muted-foreground">{hint}</span>
  ) : null;
  if (group) {
    return (
      <div role="group" aria-label={label}>
        <span className="mb-1.5 block text-[13px] font-medium">{label}</span>
        {children}
        {note}
      </div>
    );
  }
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium">{label}</span>
      {children}
      {note}
    </label>
  );
}
