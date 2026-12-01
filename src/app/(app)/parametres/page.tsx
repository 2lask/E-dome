"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Camera, ArrowRight, Bell, Wallet, UserRound, Mail } from "lucide-react";
import { useApp } from "@/lib/context";
import type { PlatformRole } from "@/lib/model/identity";
import { PLATFORM_ROLE_LABELS } from "@/lib/model/role-labels";
import type { ProfileVisibility, ToggleableSection } from "@/lib/profile-types";
import { LogoutButton } from "@/components/auth/logout-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/ui/page-header";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/* ── /parametres — les réglages du compte ────────────────────────────────────
   Uniquement ce qui fonctionne réellement : le profil, sa visibilité, les
   rôles, les e-mails (page dédiée) et le compte. Les anciens écrans de
   maquette (portefeuille, abonnement, carte de paiement, 2FA, alertes
   préremplies) ont été retirés : ils affichaient des chiffres inventés. */

const SECTION_LABELS: Record<ToggleableSection, string> = {
  about: "À propos",
  experiences: "Expériences",
  education: "Formation",
  skills: "Compétences",
  languages: "Langues",
  certifications: "Certifications",
  links: "Liens",
};

type Section = "general" | "confidentialite" | "roles" | "notifications" | "compte";

const SECTIONS: { key: Section; label: string }[] = [
  { key: "general", label: "Profil" },
  { key: "confidentialite", label: "Confidentialité" },
  { key: "roles", label: "Rôles" },
  { key: "notifications", label: "Notifications" },
  { key: "compte", label: "Compte" },
];

/* Les rôles qu'une personne peut activer : tous les `PlatformRole` sauf
   `visiteur` (l'état par défaut) et `admin` (jamais auto-attribué). */
const ALL_ROLES: PlatformRole[] = [
  "particulier", "proprietaire", "hote", "agent", "agence",
  "prestataire", "createur", "apporteur", "annonceur",
];

const LABEL = "mb-1.5 block text-[13px] font-medium";
const H2 = "text-[18px] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[20px]";

/* Une ligne « libellé · interrupteur ». Le libellé active l'interrupteur. */
function ToggleRow({ id, label, hint, checked, onChange }: { id: string; label: string; hint?: string; checked: boolean; onChange: () => void }) {
  return (
    <li className="flex min-h-14 items-center justify-between gap-4 py-3">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-[13px] text-muted-foreground">{hint}</span>}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-label={label} className={cn(!checked && "bg-input")} />
    </li>
  );
}

function LinkRow({ href, icon: Icon, title, hint }: { href: string; icon: React.ComponentType<{ className?: string }>; title: string; hint: string }) {
  return (
    <Link href={href} className="group flex min-h-14 items-center gap-3 rounded-xl border bg-card p-4 transition-colors duration-150 hover:border-border-strong sm:p-5">
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium group-hover:underline">{title}</span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">{hint}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

export default function ParametresPage() {
  const { availableRoles, toggleAvailableRole, profile, updateProfile } = useApp();
  const { addToast } = useToast();
  const [section, setSection] = useState<Section>("general");
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Ouvre la bonne section depuis un lien profond (?section=confidentialite…).
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("section");
    if (s && SECTIONS.some((x) => x.key === s)) setSection(s as Section);
  }, []);

  // Profil — seedé depuis le profil (source de vérité). Enregistrer écrit
  // dans le contexte, qui persiste et alimente /profil.
  const [genForm, setGenForm] = useState({
    avatar: profile.avatar,
    firstName: profile.firstName,
    lastName: profile.lastName,
    email: profile.email,
    phone: profile.phone ?? "",
    country: profile.location.country,
    city: profile.location.city,
    headline: profile.headline,
    bio: profile.about,
  });

  const saveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      avatar: genForm.avatar,
      firstName: genForm.firstName.trim(),
      lastName: genForm.lastName.trim(),
      email: genForm.email.trim(),
      phone: genForm.phone.trim() || undefined,
      headline: genForm.headline.trim(),
      about: genForm.bio,
      location: { city: genForm.city.trim(), country: genForm.country.trim() },
    });
    addToast("Profil enregistré.", "success");
  };

  const onAvatarFile = (file?: File) => {
    if (!file || !file.type.startsWith("image/") || file.size > 3 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => setGenForm((f) => ({ ...f, avatar: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  // Confidentialité — pilotée par profile.visibility (persisté).
  const setVis = (patch: Partial<ProfileVisibility>) =>
    updateProfile({ visibility: { ...profile.visibility, ...patch } });
  const toggleSection = (key: ToggleableSection) => {
    const hidden = profile.visibility.hiddenSections.includes(key);
    setVis({
      hiddenSections: hidden
        ? profile.visibility.hiddenSections.filter((s) => s !== key)
        : [...profile.visibility.hiddenSections, key],
    });
  };

  const current = SECTIONS.find((s) => s.key === section)!;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader className="mb-8" title="Réglages" description="Votre profil, ce qu'il montre, vos rôles et votre compte." />

      <div className="flex flex-col gap-6 md:flex-row md:gap-10">
        <nav aria-label="Sections des réglages" className="md:w-52 md:shrink-0">
          <ul className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 md:sticky md:top-6 md:mx-0 md:flex-col md:px-0">
            {SECTIONS.map((s) => (
              <li key={s.key} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setSection(s.key)}
                  aria-current={section === s.key ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 w-full items-center whitespace-nowrap rounded-lg px-3 text-left text-sm transition-colors duration-150 md:min-h-9",
                    section === s.key
                      ? "bg-subtle font-medium text-foreground"
                      : "text-secondary-text hover:bg-subtle/60 hover:text-foreground",
                  )}
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 flex-1 space-y-6">
          <h2 className={cn(H2, "sr-only")}>{current.label}</h2>

          {/* ─── Profil ───────────────────────────────────────────── */}
          {section === "general" && (
            <Card>
              <CardHeader className="border-b">
                <CardTitle>Profil</CardTitle>
                <CardDescription>Ce que les autres membres voient de vous.</CardDescription>
              </CardHeader>
              <CardContent className="pt-5 sm:pt-6">
                <form onSubmit={saveGeneral} className="space-y-5">
                  <div className="flex flex-wrap items-center gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={genForm.avatar} alt="" className="h-16 w-16 rounded-full border object-cover" />
                    <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => onAvatarFile(e.target.files?.[0])} />
                    <div>
                      <Button type="button" variant="outline" size="sm" onClick={() => avatarInputRef.current?.click()}>
                        <Camera className="h-4 w-4" aria-hidden /> Changer la photo
                      </Button>
                      <p className="mt-1.5 text-[12px] text-muted-foreground">Image de 3 Mo au plus.</p>
                    </div>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
                    {[
                      { label: "Prénom", key: "firstName" as const, auto: "given-name" },
                      { label: "Nom", key: "lastName" as const, auto: "family-name" },
                      { label: "E-mail", key: "email" as const, auto: "email", type: "email" },
                      { label: "Téléphone", key: "phone" as const, auto: "tel", type: "tel" },
                      { label: "Pays", key: "country" as const, auto: "country-name" },
                      { label: "Ville", key: "city" as const, auto: "address-level2" },
                    ].map((f) => (
                      <label key={f.key} className="block">
                        <span className={LABEL}>{f.label}</span>
                        <Input
                          type={f.type ?? "text"}
                          autoComplete={f.auto}
                          value={genForm[f.key]}
                          onChange={(e) => setGenForm({ ...genForm, [f.key]: e.target.value })}
                        />
                      </label>
                    ))}
                  </div>

                  <label className="block">
                    <span className={LABEL}>Titre professionnel</span>
                    <Input
                      value={genForm.headline}
                      onChange={(e) => setGenForm({ ...genForm, headline: e.target.value })}
                      maxLength={160}
                      placeholder="Ex. Propriétaire à Neuchâtel"
                    />
                  </label>

                  <label className="block">
                    <span className={LABEL}>À propos</span>
                    <Textarea
                      value={genForm.bio}
                      onChange={(e) => setGenForm({ ...genForm, bio: e.target.value })}
                      rows={4}
                      className="resize-y"
                    />
                  </label>

                  <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <Link href="/profil" className="inline-flex min-h-11 items-center gap-1 text-[13px] font-medium text-leman hover:underline md:min-h-0">
                      Compléter mon profil (expériences, compétences, liens) <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                    <Button type="submit" className="w-full sm:w-auto">Enregistrer</Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* ─── Confidentialité ──────────────────────────────────── */}
          {section === "confidentialite" && (
            <>
              <Card>
                <CardHeader className="border-b">
                  <CardTitle>Profil public</CardTitle>
                  <CardDescription>Ce qui apparaît sur votre profil pour les autres membres.</CardDescription>
                </CardHeader>
                <CardContent className="pb-2 sm:pb-3">
                  <ul className="divide-y">
                    {([
                      { key: "isPublic", label: "Profil public" },
                      { key: "showEmail", label: "Afficher l'e-mail" },
                      { key: "showPhone", label: "Afficher le téléphone" },
                      { key: "showStats", label: "Afficher les statistiques" },
                    ] as { key: keyof ProfileVisibility; label: string }[]).map((item) => {
                      const on = Boolean(profile.visibility[item.key]);
                      return (
                        <ToggleRow
                          key={item.key}
                          id={`vis-${item.key}`}
                          label={item.label}
                          checked={on}
                          onChange={() => setVis({ [item.key]: !on } as Partial<ProfileVisibility>)}
                        />
                      );
                    })}
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="border-b">
                  <CardTitle>Sections visibles</CardTitle>
                  <CardDescription>Choisissez les sections affichées sur votre profil public.</CardDescription>
                </CardHeader>
                <CardContent className="pb-2 sm:pb-3">
                  <ul className="divide-y">
                    {(Object.keys(SECTION_LABELS) as ToggleableSection[]).map((key) => (
                      <ToggleRow
                        key={key}
                        id={`section-${key}`}
                        label={SECTION_LABELS[key]}
                        checked={!profile.visibility.hiddenSections.includes(key)}
                        onChange={() => toggleSection(key)}
                      />
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card className="p-5 sm:p-6">
                <h3 className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">Vos données personnelles</h3>
                <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
                  Pour obtenir une copie de vos données ou demander leur effacement, écrivez-nous depuis la page Contact.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild variant="outline"><Link href="/contact">Nous contacter</Link></Button>
                  <Button asChild variant="ghost"><Link href="/confidentialite">Politique de confidentialité</Link></Button>
                </div>
              </Card>
            </>
          )}

          {/* ─── Rôles ────────────────────────────────────────────── */}
          {section === "roles" && (
            <Card>
              <CardHeader className="border-b">
                <CardTitle>Mes rôles</CardTitle>
                <CardDescription>Activez les rôles qui vous correspondent. Au moins un rôle doit rester actif.</CardDescription>
              </CardHeader>
              <CardContent className="pb-2 sm:pb-3">
                <ul className="divide-y">
                  {ALL_ROLES.map((role) => {
                    const active = availableRoles.includes(role);
                    return (
                      <ToggleRow
                        key={role}
                        id={`role-${role}`}
                        label={PLATFORM_ROLE_LABELS[role]}
                        checked={active}
                        onChange={() => {
                          toggleAvailableRole(role);
                          addToast(`${PLATFORM_ROLE_LABELS[role]} ${active ? "désactivé" : "activé"}.`, "info");
                        }}
                      />
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* ─── Notifications ────────────────────────────────────── */}
          {section === "notifications" && (
            <LinkRow
              href="/parametres/notifications"
              icon={Bell}
              title="Notifications par e-mail"
              hint="Demandes, mises en relation, décisions"
            />
          )}

          {/* ─── Compte ───────────────────────────────────────────── */}
          {section === "compte" && (
            <>
              <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
                <LinkRow href="/reglements" icon={Wallet} title="Règlements" hint="Commissions à verser ou à recevoir, coordonnées de paiement" />
                <LinkRow href="/profil" icon={UserRound} title="Mon profil" hint="Ce que les autres membres voient de vous" />
              </div>

              <Card className="p-5 sm:p-6">
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">Mot de passe et sécurité</h3>
                    <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
                      La modification du mot de passe depuis cette page n&apos;est pas encore disponible. Pour changer
                      de mot de passe ou d&apos;adresse de connexion, écrivez-nous depuis la page Contact.
                    </p>
                    <Button asChild variant="outline" className="mt-4"><Link href="/contact">Nous contacter</Link></Button>
                  </div>
                </div>
              </Card>

              <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div>
                  <h3 className="text-[15px] font-semibold leading-snug tracking-[-0.01em]">Se déconnecter</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                    Vous serez ramené à la page d&apos;accueil. Vous pourrez vous reconnecter à tout moment.
                  </p>
                </div>
                <LogoutButton className="min-h-11 shrink-0 rounded-lg md:min-h-10" />
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
