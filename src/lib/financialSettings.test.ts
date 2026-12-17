import { describe, expect, it } from "vitest";
import {
  computeOrderPaymentUpdate,
  DEFAULT_FINANCIAL_SETTINGS,
  type FinancialSettings,
} from "@/lib/financialSettings";

const settings: FinancialSettings = {
  user_id: "user-1",
  ...DEFAULT_FINANCIAL_SETTINGS,
  tax_rate: 7,
  payment_processor: "Square",
  fee_in_person_pct: 2.6,
  fee_in_person_flat: 0.15,
  fee_online_pct: 3.3,
  fee_online_flat: 0.3,
};

const order = {
  retail_amount: 100,
  discount_amount: 10,
  wholesale_amount: 40,
  is_cds: true,
  cds_shipping_cost: 5.95,
  is_myshop_order: false,
  cc_transaction_type: null,
};

describe("computeOrderPaymentUpdate", () => {
  it("uses the AddOrder financial rules and defaults a missing card type to in person", () => {
    expect(computeOrderPaymentUpdate(order, "Paid", "Credit Card", settings)).toEqual({
      payment_status: "Paid",
      payment_type: "Credit Card",
      cc_fee_amount: 2.67,
      cc_transaction_type: "in_person",
      tax_amount: 7,
      net_received: 87.33,
      net_profit: 41.38,
    });
  });

  it("uses the stored card transaction type for the processor fee", () => {
    const result = computeOrderPaymentUpdate(
      { ...order, cc_transaction_type: "online" as const },
      "Paid",
      "Credit Card",
      settings
    );

    expect(result.cc_fee_amount).toBe(3.5);
    expect(result.cc_transaction_type).toBe("online");
    expect(result.net_received).toBe(86.5);
    expect(result.net_profit).toBe(40.55);
  });

  it("clears card fees and paid financial totals when marking an order unpaid", () => {
    expect(computeOrderPaymentUpdate(order, "Unpaid", null, settings)).toEqual({
      payment_status: "Unpaid",
      payment_type: null,
      cc_fee_amount: 0,
      cc_transaction_type: null,
      tax_amount: 7,
      net_received: null,
      net_profit: null,
    });
  });

  it("does not charge a card fee on a MyShop order", () => {
    const result = computeOrderPaymentUpdate(
      { ...order, is_myshop_order: true },
      "Paid",
      "Credit Card",
      settings
    );

    expect(result.cc_fee_amount).toBe(0);
    expect(result.cc_transaction_type).toBeNull();
    expect(result.net_received).toBe(90);
    expect(result.net_profit).toBe(44.05);
  });
});
