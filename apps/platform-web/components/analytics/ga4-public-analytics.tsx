"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import { ga4PublicFrameUrl, ga4PublicReferrer } from "@/lib/analytics/ga4-public";

const subscribe = () => () => {};
const clientReferrer = () => ga4PublicReferrer(window.document.referrer);
const serverReferrer = () => null;
const clientOrigin = () => window.location.origin;

export function Ga4PublicAnalytics({ live = false }: Readonly<{ live?: boolean }>) {
  const pathname = usePathname();
  const referrer = useSyncExternalStore(subscribe, clientReferrer, serverReferrer);
  const origin = useSyncExternalStore(subscribe, clientOrigin, serverReferrer);
  const source = referrer !== null && (!live || origin === "https://mathnexa.com") ? ga4PublicFrameUrl(pathname, referrer) : null;
  if (!source) return null;
  return <iframe key={pathname} title="Public page measurement" hidden aria-hidden="true" tabIndex={-1}
    sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" src={source} />;
}
