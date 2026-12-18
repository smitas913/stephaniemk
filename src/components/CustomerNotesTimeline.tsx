import { format } from "date-fns";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchNotes, createNote, deleteNote, updateNote, fetchCustomer } from "@/lib/queries";
import { resolveLongTermFollowUpDate } from "@/lib/longTermFollowUp";
import { toLocalDateKey } from "@/lib/dateOnly";
import { NOTE_TYPES } from "@/lib/types";
import type { Note } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Plus, Trash2, Phone, Mail, MessageSquare, Calendar, RefreshCw, FileText, Users, Briefcase, Pencil, Check, X, MoreVertical, CheckCircle2, XCircle, CircleDashed, ArrowLeftRight } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const NOTE_TYPE_ICONS: Record<string, React.ElementType> = {
  Call: Phone,
  Text: MessageSquare,
  Email: Mail,
  "In Person": Calendar,
  "Follow-Up": RefreshCw,
  Exchange: ArrowLeftRight,
  Other: FileText,
};

const NOTE_TYPE_COLORS: Record<string, string> = {
  Call: "bg-blue-100 text-blue-700",
  Text: "bg-green-100 text-green-700",
  Email: "bg-purple-100 text-purple-700",
  "In Person": "bg-orange-100 text-orange-700",
  "Follow-Up": "bg-yellow-100 text-yellow-700",
  Exchange: "bg-teal-100 text-teal-700",
  Other: "bg-accent text-accent-foreground",
};

// result_type — surfaced as a distinct activity badge so Face / Career Chat /
// Booking Conversation logs are visually obvious in the timeline.
const RESULT_TYPE_META: Record<string, { icon: any; color: string; emoji: string }> = {
  "Face": { icon: Users, color: "bg-pink-100 text-pink-700", emoji: "👤" },
  "Career Chat": { icon: Briefcase, color: "bg-violet-100 text-violet-700", emoji: "💬" },
  "Booking Conversation": { icon: Calendar, color: "bg-amber-100 text-amber-700", emoji: "📅" },
};

export default function CustomerNotesTimeline({ customerId, exchangeOnly = false }: { customerId: string; exchangeOnly?: boolean }) {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [noteType, setNoteType] = useState<string>(exchangeOnly ? "Exchange" : "Call");
  const [nextFollowUp, setNextFollowUp] = useState("");
  const [noteDate, setNoteDate] = useState(toLocalDateKey());

  const { data: rawNotes = [] } = useQuery({
    queryKey: ["customer-notes-unified", customerId],
    queryFn: () => fetchNotes("Customer", customerId),
  });

  // Newest first, sorted by the user-editable note_date (falling back to created_at).
  const notes = [...rawNotes]
    .filter((note: any) => !exchangeOnly || note.note_type === "Exchange")
    .sort((a: any, b: any) => {
    const aKey = (a.note_date || "") + "T" + (a.created_at || "");
    const bKey = (b.note_date || "") + "T" + (b.created_at || "");
    return bKey.localeCompare(aKey);
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      // Default to +75d long-term touch when user leaves follow-up blank,
      // unless a sooner pending follow-up already exists (preserve priority).
      // Skipped / dismissal note types and record-only exchanges are excluded.
      let resolvedFollowUp: string | null = exchangeOnly ? null : nextFollowUp || null;
      const isDismissal = noteType === "Skipped" || noteType === "No Follow-Up Needed" || noteType === "Exchange";
      if (!resolvedFollowUp && !isDismissal) {
        const customer = await fetchCustomer(customerId).catch(() => null);
        resolvedFollowUp = resolveLongTermFollowUpDate(customer?.next_follow_up_date ?? null);
      }
      return createNote({
        entity_type: "Customer",
        customer_id: customerId,
        note_body: noteText.trim(),
        note_type: noteType,
        note_date: noteDate || toLocalDateKey(),
        next_follow_up_date: resolvedFollowUp,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-notes-unified", customerId] });
      queryClient.invalidateQueries({ queryKey: ["customer", customerId] });
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["follow-up-queue"] });
      setNoteText("");
      setNoteType(exchangeOnly ? "Exchange" : "Call");
      setNextFollowUp("");
      setNoteDate(toLocalDateKey());
      setShowForm(false);
      toast.success(noteType === "Exchange" ? "Exchange logged" : "Note saved — Last Contacted updated");
    },
    onError: (err: any) => {
      toast.error(`Failed to save note: ${err.message || "Unknown error"}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteNote,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-notes-unified", customerId] });
      queryClient.invalidateQueries({ queryKey: ["customer-unified-notes", customerId] });
      queryClient.invalidateQueries({ queryKey: ["customer", customerId] });
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["follow-up-queue"] });
      queryClient.invalidateQueries({ queryKey: ["unified-notes"] });
      toast.success("Activity fully deleted");
    },
  });

  const editMutation = useMutation({
    mutationFn: ({ id, ...updates }: { id: string; note_body?: string; note_date?: string; next_follow_up_date?: string | null }) =>
      updateNote(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customer-notes-unified", customerId] });
      queryClient.invalidateQueries({ queryKey: ["customer", customerId] });
      toast.success("Activity updated");
    },
    onError: (err: any) => toast.error(`Failed to update: ${err.message || "Unknown error"}`),
  });

  const handleSubmit = () => {
    if (!noteText.trim()) return;
    addMutation.mutate();
  };

  return (
    <Card className="border-border/50 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base">{exchangeOnly ? `Exchanges (${notes.length})` : `Activity Timeline (${notes.length})`}</CardTitle>
        <Button size="sm" variant={showForm ? "outline" : "default"} className="text-xs gap-1" onClick={() => setShowForm(!showForm)}>
          {showForm ? <X className="w-3 h-3" /> : exchangeOnly ? <ArrowLeftRight className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
          {showForm ? "Cancel" : exchangeOnly ? "Log Exchange" : "Add Note"}
        </Button>
      </CardHeader>
      <CardContent>
        {showForm && (
          <div className="mb-4 p-4 rounded-lg bg-primary/5 border-2 border-primary/20 space-y-3">
            <p className="text-sm font-semibold text-foreground">{exchangeOnly ? "Log Exchange" : "Add Note"}</p>

            {!exchangeOnly && (
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Type</label>
                <div className="flex flex-wrap gap-1.5">
                  {NOTE_TYPES.map((t) => {
                    const Icon = NOTE_TYPE_ICONS[t] || FileText;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setNoteType(t)}
                        className={cn(
                          "h-8 px-3 rounded-md text-xs font-medium border transition-colors flex items-center gap-1.5",
                          noteType === t
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border bg-background text-muted-foreground hover:bg-muted"
                        )}
                      >
                        <Icon className="w-3 h-3" />
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">{exchangeOnly ? "Exchange details *" : "Note *"}</label>
              <Textarea
                placeholder={noteType === "Exchange" ? "What was returned or swapped (product, shade, amount)..." : "What happened in this interaction..."}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                className="min-h-[80px]"
                autoFocus
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="flex-1 min-w-[140px]">
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Date Logged</label>
                <Input
                  type="date"
                  value={noteDate}
                  onChange={(e) => setNoteDate(e.target.value)}
                  className="h-9"
                />
              </div>
              {!exchangeOnly && (
                <div className="flex-1 min-w-[140px]">
                  <label className="text-xs font-medium text-muted-foreground mb-1 block">
                    Next Follow-Up <span className="font-normal">(optional)</span>
                  </label>
                  <Input
                    type="date"
                    value={nextFollowUp}
                    min={toLocalDateKey()}
                    onChange={(e) => setNextFollowUp(e.target.value)}
                    className="h-9"
                  />
                </div>
              )}
            </div>

            <Button size="sm" onClick={handleSubmit} disabled={addMutation.isPending || !noteText.trim()}>
              {addMutation.isPending ? "Saving..." : exchangeOnly ? "Save Exchange" : "Save Note"}
            </Button>
          </div>
        )}

        {notes.length === 0 ? (
          <p className="text-center text-muted-foreground py-6">{exchangeOnly ? "No exchanges yet" : "No notes yet"}</p>
        ) : (
          <div className="relative">
            <div className="absolute left-4 top-0 bottom-0 w-px bg-border" />
            <div className="space-y-3">
              {notes.map((note, idx) => (
                <NoteItem
                  key={note.id}
                  note={note}
                  isLatest={idx === 0}
                  recordOnly={exchangeOnly}
                  onDelete={() => deleteMutation.mutate(note.id)}
                  onSaveEdit={(updates) => editMutation.mutate({ id: note.id, ...updates })}
                  onUpdateOutcome={(newBody) => editMutation.mutate({ id: note.id, note_body: newBody })}
                  isSaving={editMutation.isPending}
                />
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function NoteItem({
  note,
  onDelete,
  onSaveEdit,
  onUpdateOutcome,
  isSaving,
  isLatest = false,
  recordOnly = false,
}: {
  note: Note;
  onDelete: () => void;
  onSaveEdit: (updates: { note_body?: string; note_date?: string; next_follow_up_date?: string | null }) => void;
  onUpdateOutcome: (newBody: string) => void;
  isSaving?: boolean;
  isLatest?: boolean;
  recordOnly?: boolean;
}) {
  const resultMeta = note.result_type ? RESULT_TYPE_META[note.result_type] : null;
  const Icon = resultMeta?.icon || NOTE_TYPE_ICONS[note.note_type] || FileText;
  const colors = resultMeta?.color || NOTE_TYPE_COLORS[note.note_type] || NOTE_TYPE_COLORS.Other;

  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(note.note_body || "");
  const [date, setDate] = useState(note.note_date || "");
  const [followUp, setFollowUp] = useState(note.next_follow_up_date || "");

  // Detect current outcome from the note body (logged by the Activity wizard).
  const bodyText = note.note_body || "";
  const currentOutcome: "Booked" | "Not Interested" | null =
    /\[Booked\]/i.test(bodyText) ? "Booked"
    : /\[Not Interested(\s*\/\s*DNC)?\]/i.test(bodyText) ? "Not Interested"
    : null;

  const setOutcome = (next: "Booked" | "Not Interested" | null) => {
    // Strip any existing outcome tag, then insert the new one (if any).
    const stripped = bodyText
      .replace(/\s*\[Booked\]\s*/gi, " ")
      .replace(/\s*\[Not Interested(\s*\/\s*DNC)?\]\s*/gi, " ")
      .replace(/\s{2,}/g, " ")
      .trim();
    const tag = next === "Booked" ? "[Booked]" : next === "Not Interested" ? "[Not Interested / DNC]" : "";
    const newBody = tag ? (stripped ? `${tag} ${stripped}` : tag) : stripped;
    if (newBody === bodyText) return;
    onUpdateOutcome(newBody);
  };

  const handleSave = () => {
    if (!body.trim()) {
      toast.error("Note text required");
      return;
    }
    onSaveEdit({
      note_body: body.trim(),
      note_date: date,
      next_follow_up_date: followUp || null,
    });
    setEditing(false);
  };

  return (
    <div className="relative pl-9 group">
      <div className={cn("absolute left-2 top-1 w-5 h-5 rounded-full flex items-center justify-center z-10", colors)}>
        <Icon className="w-3 h-3" />
      </div>
      <div className={cn(
        "p-3 rounded-lg border",
        isLatest ? "bg-primary/5 border-primary/30 ring-1 ring-primary/10" : "bg-muted/40 border-border/50"
      )}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              {note.result_type && (
                <span className={cn("text-[11px] px-1.5 py-0.5 rounded font-semibold", colors)}>
                  {resultMeta?.emoji} {note.result_type}
                </span>
              )}
              <span className={cn("text-[11px] px-1.5 py-0.5 rounded font-medium",
                note.result_type ? "bg-muted text-muted-foreground" : colors)}>
                {note.note_type}
              </span>
              {isLatest && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary text-primary-foreground font-semibold uppercase tracking-wide">Latest</span>
              )}
              <span className="text-[11px] text-muted-foreground">
                {note.note_date ? format(new Date(note.note_date + "T12:00"), "MMM d, yyyy") : (note.created_at ? format(new Date(note.created_at), "MMM d, yyyy") : "")}
              </span>
              {!recordOnly && note.next_follow_up_date && !editing && (
                <span className="text-[11px] text-primary font-medium">
                  → Follow-up: {new Date(note.next_follow_up_date + "T00:00:00").toLocaleDateString()}
                </span>
              )}
            </div>

            {editing ? (
              <div className="space-y-2 mt-2">
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="min-h-[70px] text-sm"
                  autoFocus
                />
                <div className="flex flex-wrap gap-2">
                  <div className="flex-1 min-w-[140px]">
                    <label className="text-[10px] font-medium text-muted-foreground block mb-0.5">Date</label>
                    <Input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  {!recordOnly && (
                    <div className="flex-1 min-w-[140px]">
                      <label className="text-[10px] font-medium text-muted-foreground block mb-0.5">Follow-up</label>
                      <Input
                        type="date"
                        value={followUp}
                        onChange={(e) => setFollowUp(e.target.value)}
                        className="h-8 text-xs"
                      />
                    </div>
                  )}
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" className="h-7 text-xs gap-1" onClick={handleSave} disabled={isSaving}>
                    <Check className="w-3 h-3" />Save
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1"
                    onClick={() => {
                      setEditing(false);
                      setBody(note.note_body || "");
                      setDate(note.note_date || "");
                      setFollowUp(note.next_follow_up_date || "");
                    }}
                  >
                    <X className="w-3 h-3" />Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-foreground whitespace-pre-wrap">{note.note_body}</p>
            )}
          </div>
          {!editing && (
            <div className="shrink-0 opacity-60 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7" title="More actions">
                    <MoreVertical className="w-4 h-4 text-muted-foreground" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onClick={() => setEditing(true)}>
                    <Pencil className="w-3.5 h-3.5 mr-2" /> Edit
                  </DropdownMenuItem>
                  {!recordOnly && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuLabel className="text-[10px] uppercase tracking-wide text-muted-foreground">Update Outcome</DropdownMenuLabel>
                      <DropdownMenuItem onClick={() => setOutcome("Booked")} disabled={currentOutcome === "Booked"}>
                        <CheckCircle2 className={cn("w-3.5 h-3.5 mr-2", currentOutcome === "Booked" ? "text-emerald-600" : "text-muted-foreground")} />
                        Booked
                        {currentOutcome === "Booked" && <Check className="w-3 h-3 ml-auto text-emerald-600" />}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setOutcome("Not Interested")} disabled={currentOutcome === "Not Interested"}>
                        <XCircle className={cn("w-3.5 h-3.5 mr-2", currentOutcome === "Not Interested" ? "text-destructive" : "text-muted-foreground")} />
                        Not Interested
                        {currentOutcome === "Not Interested" && <Check className="w-3 h-3 ml-auto text-destructive" />}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setOutcome(null)} disabled={currentOutcome === null}>
                        <CircleDashed className="w-3.5 h-3.5 mr-2 text-muted-foreground" />
                        No Outcome Yet
                        {currentOutcome === null && <Check className="w-3 h-3 ml-auto text-muted-foreground" />}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive">
                    <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
