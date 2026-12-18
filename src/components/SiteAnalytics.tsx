"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

// Visitor counts only. Share links carry the whole quiz after the "#", and lecture, quiz and folder
// addresses hold ids, so only the plain page name is sent.
function clean(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  return { ...event, url: url.origin + url.pathname.replace(/^\/(lecture|quiz|folder)\/[^/]+/, "/$1/[id]") };
}

export default function SiteAnalytics() {
  return <Analytics beforeSend={clean} />;
}
