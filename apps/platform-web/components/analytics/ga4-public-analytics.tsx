"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import { ga4PublicDocument, ga4PublicReferrer, type Ga4PublicSettings } from "@/lib/analytics/ga4-public";

const subscribe = () => () => {};
const clientReferrer = () => ga4PublicReferrer(window.document.referrer);
const serverReferrer = () => null;

export function Ga4PublicAnalytics({ settings }: Readonly<{ settings: Ga4PublicSettings }>) {
  const pathname = usePathname();
  const referrer = useSyncExternalStore(subscribe, clientReferrer, serverReferrer);
  const document = referrer !== null ? ga4PublicDocument(pathname, settings, referrer) : null;
  if (!document) return null;
  return <iframe key={pathname} title="Public page measurement" hidden aria-hidden="true" tabIndex={-1}
    sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" srcDoc={document} />;
}
