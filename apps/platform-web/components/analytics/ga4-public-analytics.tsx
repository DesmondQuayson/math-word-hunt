"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import { ga4PublicFrameUrl, ga4PublicReferrer } from "@/lib/analytics/ga4-public";

const subscribe = () => () => {};
const clientReferrer = () => ga4PublicReferrer(window.document.referrer);
const serverReferrer = () => null;

export function Ga4PublicAnalytics() {
  const pathname = usePathname();
  const referrer = useSyncExternalStore(subscribe, clientReferrer, serverReferrer);
  const source = referrer !== null ? ga4PublicFrameUrl(pathname, referrer) : null;
  if (!source) return null;
  return <iframe key={pathname} title="Public page measurement" hidden aria-hidden="true" tabIndex={-1}
    sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" src={source} />;
}
