import type {
  FulfilmentStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/lib/types";

/* Shared labels and tones so the dashboard, order list and order detail all
   describe a status the same way. */

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "Placed",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const ORDER_STATUS_TONE: Record<
  OrderStatus,
  "neutral" | "gold" | "ok" | "warn" | "bad" | "info"
> = {
  placed: "neutral",
  confirmed: "info",
  processing: "info",
  shipped: "gold",
  out_for_delivery: "gold",
  delivered: "ok",
  cancelled: "bad",
};

export const FULFILMENT_LABEL: Record<FulfilmentStatus, string> = {
  not_ordered: "Not ordered from supplier",
  ordered_from_supplier: "Ordered from supplier",
  supplier_shipped: "Supplier shipped",
  received: "Received in Qatar",
  dispatched: "Dispatched to customer",
};

export const FULFILMENT_TONE: Record<
  FulfilmentStatus,
  "neutral" | "gold" | "ok" | "warn" | "bad" | "info"
> = {
  not_ordered: "warn",
  ordered_from_supplier: "info",
  supplier_shipped: "info",
  received: "gold",
  dispatched: "ok",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Payment pending",
  paid: "Paid",
  failed: "Payment failed",
  refunded: "Refunded",
};

export const PAYMENT_STATUS_TONE: Record<
  PaymentStatus,
  "neutral" | "gold" | "ok" | "warn" | "bad" | "info"
> = {
  pending: "warn",
  paid: "ok",
  failed: "bad",
  refunded: "neutral",
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  cod: "Cash on delivery",
  card: "Card",
  apple_pay: "Apple Pay",
};

export const STOCK_LABEL = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
  preorder: "Pre-order",
} as const;
