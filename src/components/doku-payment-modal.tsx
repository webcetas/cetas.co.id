"use client";

// Re-export DanaPaymentModal as DokuPaymentModal for backward compatibility
import { DanaPaymentModal, DanaPaymentModalProps } from "./dana-payment-modal";

export type DokuPaymentChannel = "DANA" | "QRIS" | "SHOPEEPAY" | "OVO" | "VA";
export type DokuPaymentModalProps = DanaPaymentModalProps;

export const DokuPaymentModal = DanaPaymentModal;
export default DanaPaymentModal;
