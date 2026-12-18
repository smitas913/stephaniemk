import { computeMetricsForDate } from "@/lib/focusMetrics";

describe("Exchange note metrics", () => {
  it("does not count an Exchange as outreach or booking activity", () => {
    const result = computeMetricsForDate("2026-12-18", {
      unifiedNotes: [{
        entity_type: "Customer",
        customer_id: "customer-1",
        note_type: "Exchange",
        note_body: "Swapped a foundation shade",
        note_date: "2026-12-18",
        created_at: "2026-12-18T12:00:00Z",
        is_booking_attempt: true,
        is_follow_up: true,
      }],
      allNotes: [],
      customers: [{ id: "customer-1", full_name: "Test Customer" }],
      prospects: [],
      bookingLeads: [],
      consultants: [],
      events: [],
    });

    expect(result.reachOuts).toBe(0);
    expect(result.bookingAttempts).toBe(0);
    expect(result.bookingActivity).toBe(0);
  });
});
