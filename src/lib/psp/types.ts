export type PSPPaymentStatus = "pending" | "paid" | "failed" | "refunded" | "canceled";

export interface PSPCapabilities {
  pix: boolean;
  card: boolean;
  refunds: boolean;
  settlements: boolean;
  payouts: boolean;
}

export interface CreatePixChargeInput {
  amountCents: number;
  description: string;
  externalReference: string;
  payerName: string;
  payerEmail: string;
  payerCpf: string;
  idempotencyKey: string;
  notificationUrl?: string | undefined;
}

export interface PixChargeResult {
  pspPaymentId: string;
  status: PSPPaymentStatus;
  qrCodeBase64: string;
  copyPaste: string;
  expiresAt: string | null;
}

export interface PSPPaymentInfo {
  pspPaymentId: string;
  status: PSPPaymentStatus;
  amountCents: number;
  externalReference: string | null;
}

export interface PSPGateway {
  readonly providerName: string;
  readonly capabilities: PSPCapabilities;
  isConfigured(): boolean;
  createPixCharge(input: CreatePixChargeInput): Promise<PixChargeResult>;
  getPayment(pspPaymentId: string): Promise<PSPPaymentInfo>;
}
