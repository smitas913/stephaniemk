import { describe, expect, it } from "vitest";
import { countPastBookedPersonalEvents, isHeldEvent } from "./eventStatus";

const event = (overrides = {}) => ({
  event_status: "Booked",
  event_date: "2026-12-16",
  is_archived: false,
  event_scope: "Personal",
  ...overrides,
});

describe("personal held-event reporting", () => {
  it("counts Held events and excludes past Booked events", () => {
    expect(isHeldEvent(event({ event_status: "Held" }))).toBe(true);
    expect(isHeldEvent(event())).toBe(false);
  });

  it("counts only non-archived personal Booked events dated before today", () => {
    const events = [
      event(),
      event({ event_date: "2026-12-17" }),
      event({ event_date: "2026-12-18" }),
      event({ event_status: "Held" }),
      event({ is_archived: true }),
      event({ event_scope: "Unit" }),
      event({ event_date: null }),
    ];

    expect(countPastBookedPersonalEvents(events, "2026-12-17")).toBe(1);
  });
});
