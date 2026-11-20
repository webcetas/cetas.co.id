import { NextRequest, NextResponse } from "next/server";
import { applyDanaToken } from "@/lib/dana";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const authCode = typeof body?.authCode === "string" ? body.authCode.trim() : "";

    if (!authCode) {
      return NextResponse.json(
        {
          responseCode: "4000000",
          responseMessage: "Parameter authCode diperlukan",
        },
        { status: 400 }
      );
    }

    const tokenResult = await applyDanaToken(authCode);

    return NextResponse.json(tokenResult, { status: 200 });
  } catch (error) {
    console.error("[DANA apply-token API error]:", error instanceof Error ? error.message : error);
    return NextResponse.json(
      {
        responseCode: "5000000",
        responseMessage: "Internal Server Error saat memproses apply-token DANA",
      },
      { status: 500 }
    );
  }
}
