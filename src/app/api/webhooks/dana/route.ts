import { NextRequest, NextResponse } from "next/server";
import { findOrder, markOrderAsPaid } from "@/lib/order-store";
import { verifyDanaWebhookSignature, DanaWebhookPayload } from "@/lib/dana";
import { logPaymentTrace } from "@/lib/payment-logger";

export const dynamic = "force-dynamic";

/**
 * DANA Finish Notify Webhook Handler
 * Endpoint: POST /api/webhooks/dana (dan /v1.0/debit/notify)
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const url = new URL(req.url);
  const path = url.pathname;

  const timestamp = req.headers.get("x-timestamp") || "";
  const partnerId = req.headers.get("x-partner-id") || "";
  const externalId = req.headers.get("x-external-id") || "";
  const signature = req.headers.get("x-signature") || "";

  // 1. Verifikasi tanda tangan digital SNAP BI
  const isValid = verifyDanaWebhookSignature({
    timestamp,
    partnerId,
    externalId,
    path,
    body: rawBody,
    signature,
  });

  // Jika di production dan signature tidak valid, tolak dengan 401
  if (!isValid && process.env.NODE_ENV === "production" && signature) {
    logPaymentTrace({
      correlationId: externalId || "DANA_WEBHOOK",
      step: "WEBHOOK_AUTH_FAILED",
      error: "Tanda tangan digital DANA Finish Notify tidak valid",
    });
    return NextResponse.json(
      { responseCode: "4010000", responseMessage: "Unauthorized Signature" },
      { status: 401 }
    );
  }

  // 2. Parse payload notifikasi DANA
  let payload: DanaWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as DanaWebhookPayload;
  } catch {
    return NextResponse.json(
      { responseCode: "4000000", responseMessage: "Bad Request: Format JSON tidak valid" },
      { status: 400 }
    );
  }

  const orderNumber = payload.originalPartnerReferenceNo;
  const status = (payload.latestTransactionStatus || "").toUpperCase();
  const amountPaid = Number(payload.amount?.value || 0);
  const transactionId = payload.originalReferenceNo || externalId;

  if (!orderNumber || !status) {
    return NextResponse.json(
      { responseCode: "4000000", responseMessage: "Parameter wajib tidak lengkap" },
      { status: 400 }
    );
  }

  try {
    const order = await findOrder(orderNumber);
    if (!order) {
      // Order tidak ditemukan, tetap beri acknowledge agar DANA tidak retry terus-menerus
      return NextResponse.json(
        { responseCode: "2000000", responseMessage: "Successful (Order Not Found)" },
        { status: 200 }
      );
    }

    // Jika pembayaran berhasil di DANA
    if (status === "SUCCESS") {
      const settlement = await markOrderAsPaid(order.orderNumber, {
        amountPaid: amountPaid || order.totalAmount,
        paymentChannel: "DANA",
        gatewayTxId: transactionId,
        rawPayload: rawBody,
      });

      logPaymentTrace({
        correlationId: orderNumber,
        step: "DANA_ORDER_SETTLED",
        message: settlement.alreadyPaid
          ? "Duplikat notifikasi sukses DANA diakui"
          : "Pembayaran DANA berhasil diselesaikan secara otomatis",
        amountReceived: amountPaid,
      });
    }

    // Response wajib SNAP BI ke server DANA
    return NextResponse.json(
      {
        responseCode: "2000000",
        responseMessage: "Successful",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[DANA Webhook Processing Error]:", error instanceof Error ? error.message : error);
    return NextResponse.json(
      { responseCode: "5000000", responseMessage: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function GET() {
  return new Response("CETAS DANA Widget Finish Notify Webhook Active", { status: 200 });
}
