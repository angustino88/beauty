/** One part of an assistant reply. The assistant sends plain text; these are the few shapes it always uses. */
export type ReplyBlock =
  | { kind: 'text'; text: string }
  | { kind: 'list'; items: string[] }
  /** "• Bench: RF Bench 7" lines, as in a booking to confirm. */
  | { kind: 'facts'; items: { label: string; value: string }[] }
  /** The lab document an answer comes from. */
  | { kind: 'source'; text: string };

const BULLET = /^\s*[•-]\s+(.+)$/;
const SOURCE = /^(?:Sources?|Nguồn):\s*\S/i;
// A short label, so a sentence that happens to hold a colon stays a sentence; "14:00" has no space after its colon.
const FACT = /^([^:→]{1,20}):\s+(.+)$/;

function listBlock(items: string[]): ReplyBlock {
  const facts = items.map((item) => FACT.exec(item));
  return facts.every((fact) => fact !== null)
    ? { kind: 'facts', items: facts.map(([, label, value]) => ({ label, value })) }
    : { kind: 'list', items };
}

/** Splits a reply for display. Every word is kept: a line that fits no shape stays text. */
export function replyBlocks(reply: string): ReplyBlock[] {
  const blocks: ReplyBlock[] = [];
  let bullets: string[] = [];
  let lines: string[] = [];
  const flush = () => {
    const text = lines.join('\n').trim();
    if (text) blocks.push({ kind: 'text', text });
    if (bullets.length) blocks.push(listBlock(bullets));
    lines = [];
    bullets = [];
  };
  for (const line of reply.split('\n')) {
    const bullet = BULLET.exec(line);
    if (bullet) {
      if (lines.length) flush();
      bullets.push(bullet[1].trim());
    } else if (SOURCE.test(line.trim())) {
      flush();
      blocks.push({ kind: 'source', text: line.trim() });
    } else {
      if (bullets.length) flush();
      lines.push(line);
    }
  }
  flush();
  return blocks;
}

/** What a finished request did, e.g. "Booked" with the bench and time, then the rest of the reply. */
export interface DoneReply {
  title: string;
  detail: string | null;
  blocks: ReplyBlock[];
}

/** Splits the reply that ends a request: "Booked: RF Bench 7, Tue 16 Dec.", then lines such as "Booking code: BK-7". */
export function doneReply(reply: string): DoneReply {
  const [first, ...rest] = reply.trim().split('\n');
  const headline = FACT.exec(first);
  // These lines come without bullets; give them one, so they are read as facts.
  const body = rest.map((line) => (FACT.test(line) && !SOURCE.test(line) ? `• ${line}` : line)).join('\n');
  return {
    title: headline ? headline[1] : first,
    detail: headline ? headline[2].replace(/\.$/, '') : null,
    blocks: replyBlocks(body),
  };
}
