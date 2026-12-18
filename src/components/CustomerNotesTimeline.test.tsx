import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CustomerNotesTimeline from "@/components/CustomerNotesTimeline";
import { createNote, fetchCustomer, fetchNotes } from "@/lib/queries";
import { toast } from "sonner";

vi.mock("@/lib/queries", () => ({
  fetchNotes: vi.fn(),
  createNote: vi.fn(),
  deleteNote: vi.fn(),
  updateNote: vi.fn(),
  fetchCustomer: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

function renderTimeline() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <CustomerNotesTimeline customerId="customer-1" />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Add Note" }));
  fireEvent.click(screen.getByRole("button", { name: "Exchange" }));
}

describe("Exchange notes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchNotes).mockResolvedValue([]);
    vi.mocked(createNote).mockResolvedValue({} as any);
  });

  it("does not add the default long-term follow-up", async () => {
    renderTimeline();
    fireEvent.change(screen.getByPlaceholderText("What was returned or swapped (product, shade, amount)..."), {
      target: { value: "Swapped a foundation shade" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Note" }));

    await waitFor(() => expect(createNote).toHaveBeenCalledWith(expect.objectContaining({
      note_type: "Exchange",
      next_follow_up_date: null,
    })));
    expect(fetchCustomer).not.toHaveBeenCalled();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Exchange logged"));
  });

  it("keeps a manually entered next follow-up date", async () => {
    renderTimeline();
    fireEvent.change(screen.getByPlaceholderText("What was returned or swapped (product, shade, amount)..."), {
      target: { value: "Returned a cleanser" },
    });
    const dateInputs = document.querySelectorAll('input[type="date"]');
    fireEvent.change(dateInputs[1], { target: { value: "2027-02-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Note" }));

    await waitFor(() => expect(createNote).toHaveBeenCalledWith(expect.objectContaining({
      note_type: "Exchange",
      next_follow_up_date: "2027-02-01",
    })));
    expect(fetchCustomer).not.toHaveBeenCalled();
  });
});
