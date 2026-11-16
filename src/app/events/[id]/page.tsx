"use client";

import React, { use } from "react";
import { EventMicrositePortal } from "@/components/event-microsite-portal";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function EventDetailPage({ params }: PageProps) {
  const unwrappedParams = use(params);
  return <EventMicrositePortal identifier={unwrappedParams.id} />;
}
