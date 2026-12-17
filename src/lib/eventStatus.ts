import { toLocalDateKey } from "@/lib/dateOnly";
import { personalEvents } from "@/lib/eventScope";

/** Personal reports count an event as held only after its status is set to Held. */
export const isHeldEvent = (event: { event_status: string }) =>
  event.event_status === "Held";

type PastBookedEvent = {
  event_status: string;
  event_date: string | null;
  is_archived: boolean | null;
  event_scope?: string | null;
};

/** Past personal Booked events need attention before they appear in Held-only reports. */
export function countPastBookedPersonalEvents(
  events: PastBookedEvent[],
  today = toLocalDateKey(),
): number {
  return personalEvents(events).filter((event) =>
    !event.is_archived &&
    event.event_status === "Booked" &&
    !!event.event_date &&
    event.event_date.slice(0, 10) < today
  ).length;
}
