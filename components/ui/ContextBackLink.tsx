"use client";

import { useSearchParams } from "next/navigation";

import { type BackTarget, backTarget } from "@/lib/navigation/backTarget";

import { StickyBackLink } from "./StickyBackLink";

/**
 * Dugme za povratak koje zna odakle je korisnik došao (?from=/teams/zal).
 * Čita URL u browseru, pa stranica igrača može da se napravi unapred pri build-u.
 * Pravila (samo naše poznate putanje, nikad spoljni URL) su u `backTarget`.
 *
 * @param teamNames kratko ime kluba po kodu (malim slovima), za "Back to Zalgiris"
 * @param fallback kuda vodi bez (ispravnog) `from`; podrazumevano lista igrača
 */
export function ContextBackLink({
  teamNames,
  fallback,
}: {
  teamNames: Record<string, string>;
  fallback?: BackTarget;
}) {
  const { href, label } = backTarget(useSearchParams().get("from"), teamNames, fallback);
  return <StickyBackLink href={href} label={label} />;
}
