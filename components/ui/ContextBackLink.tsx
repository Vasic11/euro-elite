"use client";

import { useSearchParams } from "next/navigation";

import { backTarget } from "@/lib/navigation/backTarget";

import { StickyBackLink } from "./StickyBackLink";

/**
 * Dugme za povratak koje zna odakle je korisnik došao (?from=/teams/zal).
 * Čita URL u browseru, pa stranica igrača može da se napravi unapred pri build-u.
 * Pravila (samo naše poznate putanje, nikad spoljni URL) su u `backTarget`.
 *
 * @param teamNames kratko ime kluba po kodu (malim slovima), za "Back to Zalgiris"
 */
export function ContextBackLink({ teamNames }: { teamNames: Record<string, string> }) {
  const { href, label } = backTarget(useSearchParams().get("from"), teamNames);
  return <StickyBackLink href={href} label={label} />;
}
