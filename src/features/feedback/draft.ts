export const feedbackDraftKey = "jedna-kula-feedback-draft";
export type FeedbackDraft = { kind: string; message: string; email: string };
export function readFeedbackDraft(): FeedbackDraft | null {
  try {
    const saved = JSON.parse(localStorage.getItem(feedbackDraftKey) || "null");
    if (
      saved &&
      ["idea", "problem"].includes(saved.kind) &&
      typeof saved.message === "string" &&
      saved.message.length <= 5000 &&
      typeof saved.email === "string" &&
      saved.email.length <= 254 &&
      Number.isFinite(saved.expiresAt) &&
      saved.expiresAt > Date.now()
    )
      return { kind: saved.kind, message: saved.message, email: saved.email };
    localStorage.removeItem(feedbackDraftKey);
  } catch {
    /* Local storage may be disabled. */
  }
  return null;
}
export function saveFeedbackDraft(value: FeedbackDraft | null) {
  try {
    if (value && (value.message || value.email))
      localStorage.setItem(
        feedbackDraftKey,
        JSON.stringify({ ...value, expiresAt: Date.now() + 7 * 86400000 }),
      );
    else localStorage.removeItem(feedbackDraftKey);
    return true;
  } catch {
    return false;
  }
}
