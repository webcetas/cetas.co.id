import { NextRequest } from "next/server";
import { POST as danaPost, GET as danaGet } from "./dana/route";

// Direct root webhook handler that forwards to DANA
export async function POST(req: NextRequest) {
  return await danaPost(req);
}

export async function GET() {
  return await danaGet();
}
