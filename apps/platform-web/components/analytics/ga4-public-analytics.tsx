"use client";

import { usePathname } from "next/navigation";

import { ga4PublicDocument, type Ga4PublicSettings } from "@/lib/analytics/ga4-public";

export function Ga4PublicAnalytics({ settings }: Readonly<{ settings: Ga4PublicSettings }>) {
  const pathname = usePathname();
  const document = ga4PublicDocument(pathname, settings);
  if (!document) return null;
  return <iframe key={pathname} title="Public page measurement" hidden aria-hidden="true" tabIndex={-1}
    sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" srcDoc={document} />;
}
