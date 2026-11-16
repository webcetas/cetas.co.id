"use client";

import React, { use } from "react";
import { EventMicrositePortal } from "@/components/event-microsite-portal";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export default function EventSubdomainPage({ params }: PageProps) {
  const unwrappedParams = use(params);
  return <EventMicrositePortal identifier={unwrappedParams.slug} />;
}
