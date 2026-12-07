import { roomsNumber } from "@/lib/swiss-listing";
import Link from "next/link";
import { ArrowRight, CalendarDays, Wallet, BedDouble, Building2, Home } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { initialsAvatar } from "@/lib/current-user-profile";
import { frDay } from "@/lib/my-property";
import { formatNumber } from "@/lib/format";
import { KIND_LABEL, searchTitle, type Search } from "@/lib/recherches";

/* ── Carte d'une recherche à récompense ──────────────────────────────────────
   La récompense d'abord, dans le badge laiton (un montant : seul usage du
   laiton). Puis ce qui est cherché, en une ligne, et les critères. Sans
   état : serveur ou client. */

export function SearchCard({ s }: { s: Search }) {
  const [first, ...rest] = s.author.name.split(" ");
  const avatar = s.author.avatar || initialsAvatar(first ?? "", rest.join(" "));
  const Icon = s.kind === "vendeurs" ? Building2 : Home;
  return (
    <Link
      href={`/recherches/${s.id}`}
      className="group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors duration-150 hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <div className="flex items-start justify-between gap-3">
        <Badge>
          <Icon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden /> {KIND_LABEL[s.kind]}
        </Badge>
        <Badge variant="prime" className="num text-[13px] font-semibold">
          {formatNumber(s.rewardChf)}&nbsp;CHF
        </Badge>
      </div>
      <h3 className="mt-3 text-[15px] font-semibold leading-snug tracking-[-0.01em] decoration-border-strong underline-offset-4 group-hover:underline">{searchTitle(s)}</h3>
      {s.area && <p className="mt-0.5 text-[13px] text-muted-foreground">{s.area}</p>}
      <p className="mt-2 line-clamp-3 flex-1 text-[13px] leading-relaxed text-secondary-text">{s.description}</p>
      <ul className="num mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground">
        {s.budgetMax ? (
          <li className="inline-flex items-center gap-1"><Wallet className="h-3.5 w-3.5" aria-hidden />
            {s.kind === "vendeurs" ? "" : "max "}CHF {formatNumber(s.budgetMax)}{s.transaction === "location" && s.kind === "logement" ? " / mois" : ""}
          </li>
        ) : null}
        {s.roomsMin ? <li className="inline-flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" aria-hidden />{roomsNumber(s.roomsMin)} pièces et +</li> : null}
        {s.neededBy ? <li className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" aria-hidden />avant le {frDay(s.neededBy)}</li> : null}
      </ul>
      <div className="mt-4 flex items-center gap-2 border-t pt-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={avatar} alt="" className="h-6 w-6 rounded-full object-cover" />
        <span className="truncate text-[12px] text-muted-foreground">{s.author.name}</span>
        <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-leman">
          Proposer <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
