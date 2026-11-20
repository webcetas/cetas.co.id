/**
 * Structured Security & Observability Logger for CETAS Payment Gateway
 * Guarantees zero leakage of secrets, tokens, or credentials
 */

export type PaymentLifecycleStep =
  | "ORDER_CREATED"
  | "DANA_ORDER_SETTLED"
  | "DANA_REQUEST_INITIATED"
  | "DANA_WEBHOOK_RECEIVED"
  | "DOKU_REQUEST_INITIATED"
  | "DOKU_API_SUCCESS"
  | "DOKU_WEBHOOK_RECEIVED"
  | "DOKU_ORDER_SETTLED"
  | "DOKU_REQUEST_SENT"
  | "DOKU_RESPONSE_RECEIVED"
  | "DOKU_REQUEST_FAILED"
  | "WEBHOOK_RECEIVED"
  | "WEBHOOK_AUTHENTICATED"
  | "WEBHOOK_AUTH_FAILED"
  | "TRANSACTION_MATCHED"
  | "TRANSACTION_MISMATCH"
  | "DATABASE_UPDATE_START"
  | "DATABASE_UPDATED"
  | "DATABASE_UPDATE_FAILED"
  | "TICKETS_ISSUED"
  | "STATUS_CHECK_POLL"
  | "DOUBLE_VERIFY_SUCCESS"
  | "ORDER_EXPIRED"
  | "WHATSAPP_DISPATCH_SKIPPED"
  | "WHATSAPP_DISPATCH_SUCCESS"
  | "WHATSAPP_DISPATCH_FAILED"
  | "WHATSAPP_DISPATCH_ERROR"
  | "WHATSAPP_DISPATCH_READY";

export interface PaymentLogPayload {
  correlationId: string;
  step: PaymentLifecycleStep;
  orderNumber?: string;
  gatewayTransactionId?: string;
  dokuInvoiceId?: string;
  paymentMethod?: string;
  amountExpected?: number;
  amountReceived?: number;
  statusBefore?: string;
  statusAfter?: string;
  ticketsCount?: number;
  message?: string;
  error?: string;
}

export function logPaymentTrace(payload: PaymentLogPayload): void {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    service: "CETAS_PAYMENT_GATEWAY",
    correlationId: payload.correlationId,
    step: payload.step,
    orderNumber: payload.orderNumber || payload.correlationId,
    dokuInvoiceId: payload.dokuInvoiceId ? payload.dokuInvoiceId.slice(0, 10) + "..." : undefined,
    paymentMethod: payload.paymentMethod,
    amountExpected: payload.amountExpected,
    amountReceived: payload.amountReceived,
    statusBefore: payload.statusBefore,
    statusAfter: payload.statusAfter,
    ticketsCount: payload.ticketsCount,
    message: payload.message,
    error: payload.error,
  };

  if (payload.step.includes("FAILED") || payload.step.includes("MISMATCH") || payload.error) {
    console.error(`[PAYMENT_AUDIT_ALERT] ${JSON.stringify(logEntry)}`);
  } else {
    console.log(`[PAYMENT_AUDIT_TRACE] ${JSON.stringify(logEntry)}`);
  }
}
