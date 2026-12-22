/**
 * Saves of 5S answers, one request at a time per check. Each request carries the whole answer, so two quick edits
 * of one check (a remark, then a score) must build on each other: built from the last rendered answer, the second
 * would undo the first.
 */

export interface AnswerBody {
  score: number | null;
  is_not_applicable: boolean;
  remark: string;
}

export interface AnswerPatch {
  score?: number | null;
  isNotApplicable?: boolean;
  remark?: string;
}

export function mergeAnswer(base: AnswerBody, patch: AnswerPatch): AnswerBody {
  const isNotApplicable = patch.isNotApplicable ?? base.is_not_applicable;
  return {
    score: isNotApplicable ? null : patch.score !== undefined ? patch.score : base.score,
    is_not_applicable: isNotApplicable,
    remark: patch.remark ?? base.remark,
  };
}

interface PendingAnswer {
  /** The newest answer the user wants; edits made while a request runs replace it. */
  wanted: AnswerBody;
  done: Promise<boolean>;
}

export class AnswerSaveQueue {
  private readonly pending = new Map<number, PendingAnswer>();
  private readonly send: (answerId: number, body: AnswerBody) => Promise<unknown>;

  /** `send` stores one answer and rejects when it could not. */
  constructor(send: (answerId: number, body: AnswerBody) => Promise<unknown>) {
    this.send = send;
  }

  /** Save an edit on top of `current` (the answer on screen) or of the edit still on its way. False if it failed. */
  save(answerId: number, current: AnswerBody, patch: AnswerPatch): Promise<boolean> {
    const running = this.pending.get(answerId);
    if (running) {
      running.wanted = mergeAnswer(running.wanted, patch);
      return running.done;
    }
    const entry: PendingAnswer = { wanted: mergeAnswer(current, patch), done: Promise.resolve(true) };
    this.pending.set(answerId, entry);
    entry.done = this.run(answerId, entry);
    return entry.done;
  }

  /** Wait for every save on its way; false when one of them failed. */
  async settled(): Promise<boolean> {
    const results = await Promise.all([...this.pending.values()].map((entry) => entry.done));
    return results.every(Boolean);
  }

  private async run(answerId: number, entry: PendingAnswer): Promise<boolean> {
    try {
      let sent: AnswerBody;
      do {
        sent = entry.wanted;
        await this.send(answerId, sent);
      } while (entry.wanted !== sent);
      return true;
    } catch {
      return false;
    } finally {
      this.pending.delete(answerId);
    }
  }
}
