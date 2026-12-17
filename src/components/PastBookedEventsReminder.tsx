import { Link } from "react-router-dom";
import type { EventRecord } from "@/lib/types";
import { countPastBookedPersonalEvents } from "@/lib/eventStatus";

export default function PastBookedEventsReminder({ events }: { events: EventRecord[] }) {
  const count = countPastBookedPersonalEvents(events);
  if (count === 0) return null;

  return (
    <p className="text-xs text-muted-foreground">
      {count} past {count === 1 ? "event is" : "events are"} still marked Booked and {count === 1 ? "isn't" : "aren't"} counted.{" "}
      <Link to="/events?filter=needs-update" className="underline hover:text-primary">
        Update them
      </Link>
    </p>
  );
}
