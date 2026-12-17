import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import AddEventDialog from "@/components/AddEventDialog";
import { generateEventId } from "@/lib/eventId";
import { createEventGuest, insertNewEvent } from "@/lib/queries";
import { seedHostessCoaching } from "@/lib/hostessCoaching";

vi.mock("@/lib/queries", () => ({
  insertNewEvent: vi.fn(),
  fetchZoomDefaults: vi.fn().mockResolvedValue(null),
  createEventGuest: vi.fn().mockResolvedValue({}),
}));

vi.mock("@/lib/hostessCoaching", () => ({
  seedHostessCoaching: vi.fn().mockResolvedValue(undefined),
}));

function renderDialog() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const onOpenChange = vi.fn();
  const view = render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <AddEventDialog open onOpenChange={onOpenChange} existingEventIds={[]} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return { ...view, onOpenChange };
}

describe("Sale events", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(insertNewEvent).mockImplementation(async (payload: any) => ({ event_id: payload.event_id }) as any);
  });

  it("uses the SALE prefix", () => {
    expect(generateEventId("Sale", "2026-12-17", "Event", [])).toBe("SALE-2026-12-17-Event");
  });

  it("does not seed hostess coaching or add the hostess as a guest", async () => {
    const { onOpenChange } = renderDialog();

    fireEvent.click(screen.getByRole("button", { name: "Sale" }));
    fireEvent.change(screen.getByPlaceholderText("Optional — e.g. Glass Skin Party"), {
      target: { value: "Big Pink Weekend" },
    });
    fireEvent.change(screen.getByPlaceholderText("Optional — can add later"), {
      target: { value: "Not A Hostess" },
    });
    fireEvent.change(document.querySelector('input[type="date"]')!, {
      target: { value: "2026-12-17" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Event" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(insertNewEvent).toHaveBeenCalledWith(expect.objectContaining({
      event_id: "SALE-2026-12-17-NHostess",
      event_type: "Sale",
      event_title: "Big Pink Weekend",
    }));
    expect(seedHostessCoaching).not.toHaveBeenCalled();
    expect(createEventGuest).not.toHaveBeenCalled();
  });

  it("keeps hostess automation unchanged for parties", async () => {
    const { onOpenChange } = renderDialog();

    fireEvent.change(screen.getByPlaceholderText("Optional — can add later"), {
      target: { value: "Party Hostess" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Event" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(seedHostessCoaching).toHaveBeenCalledWith(expect.any(String), "Party Hostess");
    expect(createEventGuest).toHaveBeenCalledWith(expect.objectContaining({
      name: "Party Hostess",
      rsvp: "Yes",
    }));
  });
});
