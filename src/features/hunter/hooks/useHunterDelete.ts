import { useState, type FormEvent } from "react";
import type { HunterCard } from "@/types";

/** Delete-confirmation state for the open hunter editor. Saves pending typing
 * first, so the archive holds the latest sheet and no debounced save can
 * recreate the document after it is removed. */
export function useHunterDelete({ card, flush, onDelete, onDeleted }: {
  card: HunterCard;
  flush: () => Promise<boolean>;
  onDelete?: (card: HunterCard) => Promise<boolean>;
  onDeleted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const name = card.name?.trim() ?? "";
  const phrase = name || "DELETE";

  function request() {
    setConfirmation("");
    setError("");
    setOpen(true);
  }
  function cancel() {
    if (deleting) return;
    setOpen(false);
    setConfirmation("");
    setError("");
  }
  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onDelete || deleting || confirmation.trim() !== phrase) return;
    setDeleting(true);
    setError("");
    if (!(await flush())) {
      setDeleting(false);
      setError("Your latest changes could not be saved. Nothing was deleted; try again.");
      return;
    }
    if (await onDelete(card)) {
      onDeleted();
      return;
    }
    setDeleting(false);
    setError("The character could not be deleted. Nothing was removed; try again.");
  }

  return {
    available: !!onDelete,
    open,
    name,
    phrase,
    confirmation,
    setConfirmation,
    deleting,
    error,
    request,
    cancel,
    confirm,
  };
}
