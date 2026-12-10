"use client";

// Upload one or more scanned rejection filings, let a clerk check and correct what OCR read off the page, and save
// only once the clerk confirms. Mirrors src/app/log/TagFiling.tsx's fields (date, county, case type,
// form, tags, outcome, note) plus the per-field "Needs review" marking from src/app/import/ImportTool.tsx
// — but nothing here ever calls the AI (OCR is local and already done by the time this page runs; see
// AGENTS.md's "works fully when AI is unavailable" principle).

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { ApiError, apiFetch, errorMessage } from "@/components/data/apiClient";
import { useLoadedData } from "@/components/data/DataProvider";
import { RoleGate } from "@/components/shell/RoleGate";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip, ChipGroup } from "@/components/ui/Chip";
import type { ChipTone } from "@/components/ui/Chip";
import { ErrorSummary } from "@/components/ui/ErrorSummary";
import type { SummaryError } from "@/components/ui/ErrorSummary";
import { TextInput } from "@/components/ui/Field";
import { Pill } from "@/components/ui/Pill";
import type { PillTone } from "@/components/ui/Pill";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import type { ApiErrorCode } from "@/lib/api";
import { CASE_TYPES, COUNTIES, MIN_DATE, NOTE_MAX, OUTCOMES, TAGS, formsFor, isCaseType, isCounty, isForm } from "@/lib/domain";
import type { CaseType, County, FlagRecord, Form, Outcome, Tag } from "@/lib/domain";
import { describePersonalData, findPersonalData } from "@/lib/pii";
import { OcrDraftRow } from "@/lib/schemas";
import { isIsoDate } from "@/lib/time";
import styles from "./intake.module.css";

const PDF_FIELD = "intake-pdf";
// Mirrors T-02's limit in src/app/api/intake/extract/route.ts (MAX_PDF_BYTES). That file is a route
// handler, not a shared lib, and is not owned by this ticket, so the number is restated here rather than
// imported.
const MAX_PDF_BYTES = 20 * 1024 * 1024;

/**
 * Below this, a field is marked "Needs review" before the clerk can confirm. The extractor's own guesses
 * (draftFromText in src/server/ocr/extract.ts) score around 0.8-0.85 when a value sits next to its label
 * ("County: Marion") and around 0-0.6 for a loose, unlabelled guess or a blank field. 0.7 sits between the
 * two, so anything not read off a clearly labelled line gets flagged.
 */
const CONFIDENCE_THRESHOLD = 0.7;

export type DraftField = "date" | "county" | "caseType" | "form" | "reason";
const DRAFT_FIELDS: readonly DraftField[] = ["date", "county", "caseType", "form", "reason"];
const DRAFT_FIELD_LABELS: Record<DraftField, string> = {
  date: "Filing date",
  county: "County",
  caseType: "Case type",
  form: "Form",
  reason: "Clerk's reason",
};

/**
 * All blank, every field at zero confidence — the same shape OCR itself returns when a page has nothing
 * recognizable on it (see tests/unit/ocr-extract.test.ts). Used when a page could not be read at all, so
 * a clerk can still fill the filing in by hand through the same reviewed form.
 */
function blankDraft(): OcrDraftRow {
  return { date: "", county: "", caseType: "", form: "", reason: "", confidence: { date: 0, county: 0, caseType: 0, form: 0, reason: 0 } };
}

/**
 * Fields the clerk should check before confirming. County is never included when `lockedCounty` is set:
 * `startingState` always overrides the OCR guess with the clerk's own locked county in that case (the OCR
 * value is never used), so a "Needs review" pill on a read-only, clerk-locked county field would point at
 * a review that was never actually about the OCR guess, and one the clerk cannot act on anyway.
 */
export function lowConfidenceFields(draft: OcrDraftRow, lockedCounty: County | null): DraftField[] {
  return DRAFT_FIELDS.filter((field) => field !== "county" || !lockedCounty).filter((field) => draft.confidence[field] < CONFIDENCE_THRESHOLD);
}

const NEEDS_REVIEW_HINT = "Needs review — check against the filing.";

/**
 * The visual "Needs review" Pill sits after the control as a sibling, so it is never reached by
 * Field.tsx's own aria-describedby wiring (built only from a control's own `hint`/`error` props) — a
 * screen reader user tabbing to the control won't hear it. Folding the same text into the control's
 * `hint` (merged with any hint it already has) gets it announced through that existing wiring, with no
 * change to Field/Select/TextInput themselves. The Pill stays, for sighted clerks scanning the form.
 */
function reviewHint(flagged: boolean, existingHint?: string): string | undefined {
  if (!flagged) return existingHint;
  return existingHint ? `${existingHint} ${NEEDS_REVIEW_HINT}` : NEEDS_REVIEW_HINT;
}

/**
 * Calls T-02's extract route directly: the body is raw PDF bytes, not JSON, so this cannot go through
 * components/data/apiClient.ts's apiFetch (JSON only). Errors are turned into the same ApiError shape
 * apiFetch itself throws, so errorMessage() and the usual ApiError checks still work on them.
 */
async function requestExtract(file: File): Promise<OcrDraftRow> {
  let response: Response;
  try {
    response = await fetch("/api/intake/extract", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "content-type": "application/pdf", accept: "application/json" },
      body: file,
    });
  } catch {
    throw new ApiError(0, "network", "Could not reach the server. Check the connection and try again.");
  }
  let parsed: unknown = null;
  try {
    const text = await response.text();
    parsed = text === "" ? null : JSON.parse(text);
  } catch {
    parsed = null;
  }
  if (!response.ok) {
    const body = parsed as { error?: { code?: string; message?: string; requestId?: string } } | null;
    throw new ApiError(response.status, (body?.error?.code as ApiErrorCode | undefined) ?? "unprocessable", body?.error?.message ?? "This file could not be read. Try again.", {
      requestId: body?.error?.requestId ?? null,
    });
  }
  // Defensive: the server already returns OcrDraftRow's exact shape, but this is a page that moves PII
  // risk (a scanned filing) through the client, so the response is checked rather than cast.
  return OcrDraftRow.parse(parsed);
}

// Ids of the draft form's controls, so the error summary and the server's field paths can point at them.
const FIELD_IDS = {
  date: "intake-date",
  county: "intake-county",
  caseType: "intake-case-type",
  form: "intake-form",
  tags: "intake-tags",
  outcome: "intake-outcome",
  note: "intake-note",
} as const;
type FieldKey = keyof typeof FIELD_IDS;
type FieldErrors = Partial<Record<FieldKey, string>>;
const isFieldKey = (value: string): value is FieldKey => value in FIELD_IDS;

const OUTCOME_TONES: Record<Outcome, ChipTone> = {
  Rejected: "danger",
  "Returned to fix": "warning",
  "Fixed at counter": "success",
};

interface FormState {
  date: string;
  county: County;
  caseType: CaseType;
  form: Form;
  note: string;
  tags: Tag[];
  outcome: Outcome;
}

/** Starting values for the editable form: the OCR guess where it is usable, a safe default otherwise. */
function startingState(draft: OcrDraftRow, todayIso: string, lockedCounty: County | null): FormState {
  const caseType = isCaseType(draft.caseType) ? draft.caseType : CASE_TYPES[0];
  const forms = formsFor(caseType);
  const form = isForm(draft.form) && forms.includes(draft.form) ? draft.form : forms[0];
  const date = isIsoDate(draft.date) && draft.date >= MIN_DATE && draft.date <= todayIso ? draft.date : todayIso;
  const county = lockedCounty ?? (isCounty(draft.county) ? draft.county : COUNTIES[0]);
  return { date, county, caseType, form, note: draft.reason.replace(/\s+/g, " ").trim().slice(0, NOTE_MAX), tags: [], outcome: "Rejected" };
}

interface DraftEditorProps {
  draft: OcrDraftRow;
  /** False for a blank draft filled in by hand after extraction failed; true for an OCR draft. */
  fromOcr: boolean;
  lockedCounty: County | null;
  todayIso: string;
  onSaved: () => void;
  onCancel: () => void;
  cancelLabel: string;
}

function DraftEditor({ draft, fromOcr, lockedCounty, todayIso, onSaved, onCancel, cancelLabel }: DraftEditorProps) {
  const [state, setState] = useState<FormState>(() => startingState(draft, todayIso, lockedCounty));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const focusSummary = useRef(false);

  const review = useMemo(() => lowConfidenceFields(draft, lockedCounty), [draft, lockedCounty]);
  const noteFindings = useMemo(() => findPersonalData(state.note), [state.note]);

  const summary = useMemo<SummaryError[]>(() => {
    const items: SummaryError[] = (Object.keys(FIELD_IDS) as FieldKey[]).flatMap((key) => {
      const message = errors[key];
      return message ? [{ message, fieldId: FIELD_IDS[key] }] : [];
    });
    return formError ? [...items, { message: formError }] : items;
  }, [errors, formError]);

  useEffect(() => {
    if (focusSummary.current && summary.length > 0) {
      focusSummary.current = false;
      summaryRef.current?.focus();
    }
  }, [summary]);

  const fail = (fieldErrors: FieldErrors, message: string | null = null) => {
    focusSummary.current = true;
    setErrors(fieldErrors);
    setFormError(message);
  };

  const changeCaseType = (value: string) => {
    if (!isCaseType(value)) return;
    setState((current) => ({ ...current, caseType: value, form: formsFor(value)[0] }));
  };

  const toggleTag = (tag: Tag) => {
    setState((current) => ({ ...current, tags: current.tags.includes(tag) ? current.tags.filter((item) => item !== tag) : [...current.tags, tag] }));
    setErrors((current) => (current.tags ? { ...current, tags: undefined } : current));
  };

  const validate = (): FieldErrors => {
    const found: FieldErrors = {};
    if (!isIsoDate(state.date)) found.date = "Enter the filing date.";
    else if (state.date > todayIso) found.date = "The filing date cannot be in the future.";
    else if (state.date < MIN_DATE) found.date = "The filing date cannot be before 2020.";
    if (state.tags.length === 0) found.tags = "Choose at least one problem.";
    if (noteFindings.length > 0) found.note = `${describePersonalData(noteFindings)} Remove it, then confirm.`;
    return found;
  };

  const confirm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const found = validate();
    if (Object.keys(found).length > 0) {
      fail(found);
      return;
    }

    const note = state.note.trim();
    // Which of the OCR draft's five raw fields the clerk changed before confirming — audit metadata
    // only (booleans), never the raw OCR text. See OcrEditedFields in src/server/repo/types.ts.
    const body = {
      date: state.date,
      county: state.county,
      caseType: state.caseType,
      form: state.form,
      tags: TAGS.filter((tag) => state.tags.includes(tag)),
      outcome: state.outcome,
      ...(note ? { note } : {}),
      edited: {
        date: state.date !== draft.date,
        county: state.county !== draft.county,
        caseType: state.caseType !== draft.caseType,
        form: state.form !== draft.form,
        reason: note !== draft.reason,
      },
    };

    setSaving(true);
    setErrors({});
    setFormError(null);
    try {
      await apiFetch<FlagRecord>("/api/intake/confirm", { method: "POST", body });
      onSaved();
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "invalid_input" && caught.issues.length > 0) {
        const fromServer: FieldErrors = {};
        const other: string[] = [];
        for (const issue of caught.issues) {
          const key = issue.path.split(".")[0];
          if (isFieldKey(key)) fromServer[key] ??= issue.message;
          else other.push(issue.message);
        }
        fail(fromServer, other.length > 0 ? other.join(" ") : null);
      } else if (caught instanceof ApiError && caught.code === "personal_data") {
        fail({ note: `${caught.message} Remove it, then confirm.` });
      } else {
        fail({}, `Not saved. ${errorMessage(caught)}`);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Check the draft before saving">
      <form className={styles.stack} onSubmit={(event) => void confirm(event)} noValidate>
        <ErrorSummary ref={summaryRef} errors={summary} title="This entry was not saved" />

        {!fromOcr ? (
          <Alert tone="info" title="Filling this in by hand.">
            The page could not be read automatically. Every field below starts blank — fill in what the filing shows.
          </Alert>
        ) : review.length > 0 ? (
          <Alert tone="warning" title={`${review.length} of 5 fields need review.`}>
            The scan was not clear enough to trust {review.map((field) => DRAFT_FIELD_LABELS[field]).join(", ")}. Check each one against the filing before confirming.
          </Alert>
        ) : (
          <Alert tone="success" title="Every field was read with good confidence.">
            Check them against the filing anyway before confirming.
          </Alert>
        )}

        <div className={styles.fields}>
          <div className={styles.fieldReview}>
            {lockedCounty ? (
              <TextInput id={FIELD_IDS.county} label="County" value={lockedCounty} onChange={() => undefined} readOnly hint="Set by your account." />
            ) : (
              <Select
                id={FIELD_IDS.county}
                label="County"
                value={state.county}
                onChange={(value) => {
                  if (isCounty(value)) setState((current) => ({ ...current, county: value }));
                }}
                options={COUNTIES}
                error={errors.county}
                hint={reviewHint(fromOcr && review.includes("county"))}
              />
            )}
            {fromOcr && review.includes("county") ? <Pill tone="warning">Needs review</Pill> : null}
          </div>

          <div className={styles.fieldReview}>
            <TextInput
              id={FIELD_IDS.date}
              label="Filing date"
              type="date"
              mono
              value={state.date}
              onChange={(value) => {
                setState((current) => ({ ...current, date: value }));
                setErrors((current) => (current.date ? { ...current, date: undefined } : current));
              }}
              min={MIN_DATE}
              max={todayIso}
              error={errors.date}
              required
              hint={reviewHint(fromOcr && review.includes("date"))}
            />
            {fromOcr && review.includes("date") ? <Pill tone="warning">Needs review</Pill> : null}
          </div>

          <div className={styles.fieldReview}>
            <Select
              id={FIELD_IDS.caseType}
              label="Case type"
              value={state.caseType}
              onChange={changeCaseType}
              options={CASE_TYPES}
              error={errors.caseType}
              hint={reviewHint(fromOcr && review.includes("caseType"))}
            />
            {fromOcr && review.includes("caseType") ? <Pill tone="warning">Needs review</Pill> : null}
          </div>

          <div className={styles.fieldReview}>
            <Select
              id={FIELD_IDS.form}
              label="Form"
              value={state.form}
              onChange={(value) => {
                if (isForm(value)) setState((current) => ({ ...current, form: value }));
              }}
              options={formsFor(state.caseType)}
              error={errors.form}
              hint={reviewHint(fromOcr && review.includes("form"))}
            />
            {fromOcr && review.includes("form") ? <Pill tone="warning">Needs review</Pill> : null}
          </div>
        </div>

        <ChipGroup id={FIELD_IDS.tags} label="What was wrong? Choose all that apply." error={errors.tags}>
          {TAGS.map((tag) => (
            <Chip key={tag} pressed={state.tags.includes(tag)} onPressedChange={() => toggleTag(tag)}>
              {tag}
            </Chip>
          ))}
        </ChipGroup>

        <ChipGroup id={FIELD_IDS.outcome} label="What happened to the filing?" error={errors.outcome}>
          {OUTCOMES.map((item) => (
            <Chip key={item} pressed={state.outcome === item} onPressedChange={() => setState((current) => ({ ...current, outcome: item }))} tone={OUTCOME_TONES[item]}>
              {item}
            </Chip>
          ))}
        </ChipGroup>

        <div className={styles.note}>
          <div className={styles.fieldReview}>
            <TextInput
              id={FIELD_IDS.note}
              label="Clerk's reason"
              optional
              value={state.note}
              onChange={(value) => {
                setState((current) => ({ ...current, note: value }));
                setErrors((current) => (current.note ? { ...current, note: undefined } : current));
              }}
              maxLength={NOTE_MAX}
              hint={reviewHint(
                fromOcr && review.includes("reason"),
                `What the filing shows, up to ${NOTE_MAX} characters. Do not include names, case numbers, addresses or phone numbers.`,
              )}
              error={errors.note}
            />
            {fromOcr && review.includes("reason") ? <Pill tone="warning">Needs review</Pill> : null}
          </div>
          {/* Always in the page, so the warning is announced when it appears while typing. */}
          <div aria-live="polite">
            {noteFindings.length > 0 && !errors.note ? (
              <Alert tone="warning" title={describePersonalData(noteFindings)}>
                Found: {noteFindings.map((finding) => `"${finding.match}"`).join(", ")}. Remove it before confirming.
              </Alert>
            ) : null}
          </div>
        </div>

        <div className={styles.actions}>
          <Button type="submit" variant="accent" loading={saving}>
            Confirm and save
          </Button>
          <Button onClick={onCancel} disabled={saving}>
            {cancelLabel}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** More than this at once is a stack to work through in separate sittings, and bounds what the browser holds. */
const MAX_FILES = 10;
/** Files read ahead of the one being reviewed, so a clerk is not waiting on OCR between drafts. */
const READ_AHEAD = 1;

type ItemStatus = "waiting" | "reading" | "ready" | "failed" | "saved" | "skipped";

/** One PDF in the queue. The file's name is shown only in this browser tab; it is never sent or stored. */
interface QueueItem {
  id: number;
  name: string;
  status: ItemStatus;
  /** Set once the file was read, or by hand when it could not be. */
  draft?: OcrDraftRow;
  /** False for a blank draft filled in by hand after extraction failed. */
  fromOcr: boolean;
  /** Why reading failed. */
  message?: string;
}

const STATUS_PILLS: Record<ItemStatus, { label: string; tone: PillTone }> = {
  waiting: { label: "Waiting", tone: "neutral" },
  reading: { label: "Reading", tone: "primary" },
  ready: { label: "Ready to check", tone: "primary" },
  failed: { label: "Could not read", tone: "danger" },
  saved: { label: "Saved", tone: "success" },
  skipped: { label: "Skipped", tone: "warning" },
};

const isFinished = (item: QueueItem) => item.status === "saved" || item.status === "skipped";

/** Why a chosen file cannot be queued, or null when it can. */
function fileProblem(file: File): string | null {
  const looksLikePdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!looksLikePdf) return `${file.name} is not a PDF.`;
  if (file.size > MAX_PDF_BYTES) return `${file.name} is larger than 20 MB. Scan at a lower resolution or split it.`;
  return null;
}

function IntakeForm() {
  const { user, todayIso, refresh } = useLoadedData();
  const { toast } = useToast();
  const [items, setItems] = useState<QueueItem[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // The File objects, kept out of state and dropped as soon as a file has been read.
  const files = useRef(new Map<number, File>());
  const started = useRef(new Set<number>());
  const nextId = useRef(0);

  const lockedCounty = user.role === "clerk" ? user.county : null;
  const active = items.find((item) => !isFinished(item));

  const update = (id: number, changes: Partial<QueueItem>) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  };

  // Reads one file at a time, staying at most READ_AHEAD files ahead of the clerk's review. One at a time
  // keeps the server's OCR work and the 60 requests-per-minute limit well in hand.
  useEffect(() => {
    if (items.some((item) => item.status === "reading")) return;
    const waitingForReview = items.filter((item) => item.status === "ready" || item.status === "failed").length;
    const next = items.find((item) => item.status === "waiting");
    const file = next ? files.current.get(next.id) : undefined;
    if (!next || !file || waitingForReview > READ_AHEAD || started.current.has(next.id)) return;
    started.current.add(next.id);
    update(next.id, { status: "reading" });
    requestExtract(file)
      .then((draft) => update(next.id, { status: "ready", draft, fromOcr: true }))
      .catch((caught: unknown) => update(next.id, { status: "failed", message: errorMessage(caught) }))
      .finally(() => files.current.delete(next.id));
  }, [items]);

  const onFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []);
    // Reset the control so choosing the same files again fires a change.
    event.target.value = "";
    if (chosen.length === 0) return;
    if (chosen.length > MAX_FILES) {
      setFileError(`Choose up to ${MAX_FILES} files at a time. You chose ${chosen.length}.`);
      return;
    }
    const problems = chosen.map(fileProblem).filter((problem): problem is string => problem !== null);
    if (problems.length > 0) {
      setFileError(problems.join(" "));
      return;
    }
    setFileError(null);
    const queued = chosen.map((file): QueueItem => {
      const id = nextId.current++;
      files.current.set(id, file);
      return { id, name: file.name, status: "waiting", fromOcr: true };
    });
    setItems(queued);
  };

  // T-02's own route comment: a page that fails to render or recognize is not the clerk's fault to
  // diagnose, so the same reviewed form opens blank for the filing to be entered by hand instead.
  const fillByHand = (id: number) => update(id, { status: "ready", draft: blankDraft(), fromOcr: false, message: undefined });

  const skip = (id: number) => update(id, { status: "skipped" });

  const onSaved = (id: number) => {
    toast({ message: "Saved. The filing was added to the tracker.", tone: "success" });
    update(id, { status: "saved" });
    void refresh();
  };

  const clearQueue = () => {
    files.current.clear();
    started.current.clear();
    setFileError(null);
    setItems([]);
  };

  if (user.role === "clerk" && !lockedCounty) {
    return (
      <Alert tone="error" title="Your account has no county assigned.">
        A clerk can only add filings for their own county. Ask an administrator to set the county on your account.
      </Alert>
    );
  }

  const position = active ? items.indexOf(active) + 1 : items.length;
  const savedCount = items.filter((item) => item.status === "saved").length;
  const skippedCount = items.filter((item) => item.status === "skipped").length;

  return (
    <div className={styles.stack}>
      <Card title="Upload scanned filings">
        <p>Choose up to {MAX_FILES} PDFs, up to 20 MB each. A few pages at normal scan resolution works best. You check and confirm one filing at a time.</p>
        {fileError ? (
          <Alert tone="error" title="Those files could not be used.">
            {fileError}
          </Alert>
        ) : null}
        <div className={styles.actions}>
          <Button icon="upload" disabled={active !== undefined} onClick={() => fileRef.current?.click()}>
            Upload PDFs
          </Button>
          <input ref={fileRef} id={PDF_FIELD} type="file" accept="application/pdf,.pdf" multiple hidden onChange={onFiles} data-testid="intake-file" />
        </div>
        <p className={styles.hint}>This only reads the pages. Nothing is added to the tracker until you confirm each draft.</p>
      </Card>

      <div className={items.length > 1 ? styles.review : undefined}>
        {items.length > 1 ? (
          <Card title={active ? `Filing ${position} of ${items.length}` : "All filings checked"}>
            <ul className={styles.queue} aria-label="Files in this batch">
              {items.map((item) => (
                <li key={item.id} className={styles.queueItem} aria-current={item.id === active?.id ? "step" : undefined}>
                  <span className={styles.queueName}>{item.name}</span>
                  <Pill tone={STATUS_PILLS[item.status].tone}>{STATUS_PILLS[item.status].label}</Pill>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <div className={styles.stack}>
          {active && (active.status === "waiting" || active.status === "reading") ? (
            <Alert tone="info" title={`Reading ${active.name}…`} live>
              This takes a few seconds a page.
            </Alert>
          ) : null}

          {active?.status === "failed" ? (
            <Alert
              tone="error"
              title={`${active.name} could not be read.`}
              live
              action={
                <div className={styles.actions}>
                  <Button onClick={() => skip(active.id)}>{items.length > 1 ? "Skip this file" : "Try another file"}</Button>
                  <Button variant="primary" onClick={() => fillByHand(active.id)}>
                    Fill in by hand instead
                  </Button>
                </div>
              }
            >
              {active.message}
            </Alert>
          ) : null}

          {active?.status === "ready" && active.draft ? (
            <DraftEditor
              key={active.id}
              draft={active.draft}
              fromOcr={active.fromOcr}
              lockedCounty={lockedCounty}
              todayIso={todayIso}
              onSaved={() => onSaved(active.id)}
              onCancel={() => skip(active.id)}
              cancelLabel={items.length > 1 ? "Skip this file" : "Start over"}
            />
          ) : null}
        </div>
      </div>

      {items.length > 1 && !active ? (
        <Alert
          tone="success"
          title={`Done. ${savedCount} saved, ${skippedCount} skipped.`}
          live
          action={<Button onClick={clearQueue}>Scan more filings</Button>}
        >
          Nothing was added for skipped files.
        </Alert>
      ) : null}
    </div>
  );
}

export function IntakeTool() {
  return (
    <RoleGate
      allow={["clerk", "admin"]}
      title="Scanning a filing is done by clerks"
      message="Court leaders can read the dashboard and the workspace, but cannot add filings."
    >
      <IntakeForm />
    </RoleGate>
  );
}
