import { NextRequest } from "next/server";
import { POST as handleDanaWebhook, GET as handleDanaGet } from "@/app/api/webhooks/dana/route";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return handleDanaWebhook(req);
}

export async function GET() {
  return handleDanaGet();
}
