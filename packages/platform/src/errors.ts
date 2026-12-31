/**
 * The error catalog. Every way the pipeline can fail is a named, structured
 * value listed in docs/PIPELINE.md. An error observed at runtime that is not
 * in this file is itself a bug.
 *
 * The rule: configuration and distribution problems kill the run loudly;
 * unit-of-work problems degrade the brief quietly and honestly.
 */
import { Data } from "effect"

// -- Stage 0: preflight (all fatal) -----------------------------------------

export class MastheadInvalid extends Data.TaggedError("MastheadInvalid")<{
  readonly path: string
  readonly reason: string
}> {
  // The run dies on this error and the log prints its message: say what
  // is wrong and where, not "An error has occurred" (found the first
  // time the flagship declared sections and shared a feed between two).
  constructor(args: { readonly path: string; readonly reason: string }) {
    super(args)
    this.message = `${args.path}: ${args.reason}`
  }
}

export class OllamaDown extends Data.TaggedError("OllamaDown")<{
  readonly url: string
  readonly cause: unknown
}> {}

export class ModelMissing extends Data.TaggedError("ModelMissing")<{
  readonly model: string
  readonly installed: ReadonlyArray<string>
}> {}

export class BriefAlreadyPublished extends Data.TaggedError(
  "BriefAlreadyPublished"
)<{
  readonly date: string
  readonly path: string
}> {}

/** A pinned model's digest changed — someone pulled a new build. Nobody
 * changes the paper's mind by shipping an update (NORTH-STAR §10): the
 * press stops until the editor re-pins deliberately. */
export class ModelDrifted extends Data.TaggedError("ModelDrifted")<{
  readonly model: string
  readonly expected: string
  readonly actual: string
}> {}

// -- Stage 1-2: feeds (per-feed, never fatal to the run) --------------------

export class FeedUnreachable extends Data.TaggedError("FeedUnreachable")<{
  readonly outlet: string
  readonly url: string
  readonly cause: unknown
  /** Timeouts and 5xx are transient (retried); a 403/404 is a closed door. */
  readonly transient: boolean
}> {}

export class FeedMalformed extends Data.TaggedError("FeedMalformed")<{
  readonly outlet: string
  readonly url: string
  readonly cause: unknown
}> {}

// -- Stage 7: articles (account-level: the account drops, never the run) ----

export class ArticleUnfetchable extends Data.TaggedError("ArticleUnfetchable")<{
  readonly outlet: string
  readonly url: string
  readonly cause: unknown
  readonly transient: boolean
}> {}

export class ArticleUnreadable extends Data.TaggedError("ArticleUnreadable")<{
  readonly outlet: string
  readonly url: string
}> {}

// -- Stages 4/6b/8: the inference provider did not answer. Retried by the
// stage; what an exhausted retry means is the stage's call — at 4 the run
// stops (and resumes from the journal), at 6b there is no nomination,
// at 8/9 it escalates to PressStalled. ---------------------------------------

export class OllamaCallFailed extends Data.TaggedError("OllamaCallFailed")<{
  /** Which unit of work was in flight, e.g. "pair 123-456". */
  readonly unit: string
  readonly cause: unknown
}> {}

// -- Stage 8: composite (a shapeless draft drops the story; a dead press
// stops the run) -------------------------------------------------------------

export class DraftMalformed extends Data.TaggedError("DraftMalformed")<{
  readonly clusterHash: string
  readonly raw: string
}> {}

/** A watched document's front door did not answer — timeouts and 5xx are
 * transient and retried; a 4xx is a closed door and fails fast. Degrades
 * (the door is absent from the morning, and the report says so). */
export class DocumentUnfetchable extends Data.TaggedError("DocumentUnfetchable")<{
  readonly source: string
  readonly url: string
  readonly cause: unknown
  readonly transient: boolean
}> {}

/** Verification violations survived the one revision pass — the cage's
 * terminal verdict for a story, never for the run. The story drops with
 * the violations journaled as its reason; a gap over a guess (§5). Named
 * because no stage may fail anonymously, even story-locally. */
export class BriefUnverifiable extends Data.TaggedError("BriefUnverifiable")<{
  readonly clusterHash: string
  readonly violations: ReadonlyArray<string>
}> {}

/** The compositor stopped answering (timeout, HTTP error, broken journal) —
 * machinery, not editorial. 2026-08-02: eight straight 5-minute timeouts
 * were absorbed as story drops, and the press "succeeded" with a 0-story
 * edition — which suppressed the email and armed the already-published
 * guard against every hourly retry. The press stops loudly instead; the
 * next retry resumes from the journal. */
export class PressStalled extends Data.TaggedError("PressStalled")<{
  readonly clusterHash: string
  readonly cause: unknown
}> {}

// -- Stage 4: distribution tripwire (fatal) ----------------------------------

export class VerdictsSuspicious extends Data.TaggedError("VerdictsSuspicious")<{
  readonly judged: number
  readonly yes: number
  readonly no: number
  readonly reason: string
}> {}

// -- Stage 3: prefilter tripwire (fatal) -------------------------------------

export class FunnelAnomalous extends Data.TaggedError("FunnelAnomalous")<{
  readonly items: number
  readonly candidatePairs: number
  readonly reason: string
}> {
  // Fatal, so the log prints the message: give the numbers and the reason
  // (the 2026-12-29 log said only "An error has occurred").
  constructor(args: {
    readonly items: number
    readonly candidatePairs: number
    readonly reason: string
  }) {
    super(args)
    this.message =
      `${args.items} news items, ${args.candidatePairs} candidate pairs: ${args.reason}`
  }
}
