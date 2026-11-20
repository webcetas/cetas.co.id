import { NextRequest, NextResponse } from "next/server";
import { findOrder, markOrderAsPaid, getTicketsByOrder } from "@/lib/order-store";
import { queryDanaPaymentStatus } from "@/lib/dana";
import { logPaymentTrace } from "@/lib/payment-logger";
import QRCode from "qrcode";

export const dynamic = "force-dynamic";

declare global {
  var __cetasDanaPaymentStatusChecks: Map<string, number> | undefined;
}

const statusChecks = globalThis.__cetasDanaPaymentStatusChecks ?? new Map<string, number>();
globalThis.__cetasDanaPaymentStatusChecks = statusChecks;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber: rawOrderNumber } = await params;
    const orderNumber = rawOrderNumber?.trim();
    if (!orderNumber) {
      return NextResponse.json({ success: false, message: "Nomor pesanan diperlukan" }, { status: 400 });
    }

    let order = await findOrder(orderNumber);
    if (!order) {
      return NextResponse.json({ success: false, message: "Pesanan tidak ditemukan" }, { status: 404 });
    }

    // Polling status DANA jika transaksi masih PENDING
    if (order.paymentStatus === "PENDING" && order.paymentGateway === "DANA") {
      const ageMs = Date.now() - new Date(order.createdAt).getTime();
      const lastCheckAt = statusChecks.get(order.orderNumber) || 0;
      // Periksa setelah 15 detik dan throttle tiap 10 detik
      const shouldQueryDana = ageMs >= 15_000 && Date.now() - lastCheckAt >= 10_000;

      if (shouldQueryDana) {
        statusChecks.set(order.orderNumber, Date.now());
        try {
          const result = await queryDanaPaymentStatus(order.orderNumber);
          if (result.isPaid) {
            await markOrderAsPaid(order.orderNumber, {
              amountPaid: result.amount || order.totalAmount,
              paymentChannel: "DANA",
              gatewayTxId: result.referenceNo,
            });
            order = await findOrder(orderNumber);
          }
        } catch (error) {
          console.warn("[DANA status check fallback]:", error instanceof Error ? error.message : "unknown error");
        }
      }
    }

    logPaymentTrace({
      correlationId: orderNumber,
      step: "STATUS_CHECK_POLL",
      statusBefore: order?.paymentStatus,
    });

    const tickets = order?.paymentStatus === "PAID" ? await getTicketsByOrder(order.orderNumber) : [];
    const ticketsWithQr = await Promise.all(
      tickets.map(async (ticket) => {
        let qrDataUrl = "";
        try {
          qrDataUrl = await QRCode.toDataURL(ticket.qrString, {
            errorCorrectionLevel: "M",
            margin: 1,
            width: 280,
          });
        } catch {}
        return { ...ticket, qrDataUrl };
      })
    );

    return NextResponse.json({
      success: true,
      orderNumber: order?.orderNumber,
      isPaid: order?.paymentStatus === "PAID",
      paymentStatus: order?.paymentStatus || "PENDING",
      paymentChannel: order?.paymentChannel || order?.paymentMethod || "DANA",
      totalAmount: order?.totalAmount,
      settledAt: order?.settledAt,
      tickets: ticketsWithQr,
    });
  } catch (error) {
    console.error("[Order Status API Error]:", error instanceof Error ? error.message : "unknown error");
    return NextResponse.json({ success: false, message: "Gagal memeriksa status pesanan" }, { status: 502 });
  }
}
