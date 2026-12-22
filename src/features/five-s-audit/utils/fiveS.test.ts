import test from 'node:test';
import assert from 'node:assert/strict';
import { AnswerSaveQueue, mergeAnswer, type AnswerBody } from './answerSaves.ts';
import { bandFor, photoRuleText, pillarPercent, previewScore, roundHalfUp, scoreMeaning, type ScoreInput } from './scoring.ts';
import { formatPhotoNumbers, isAcceptedPhotoFile, parsePhotoNumbers, sortDroppedFiles } from './photoNumbers.ts';
import { entryKeyAction } from './keyboardEntry.ts';
import { blockerLines, firstProblem, isSubmittable, photoNeeded, submitBlockers, uploadLine } from './submitBlockers.ts';
import { checkNumbers, groupByPillar, PILLARS, pillarLabel } from './pillars.ts';
import { auditPath, openAuditPath } from './paths.ts';
import { placeFromLookup } from './scannedPlace.ts';
import { emptyCheck, moveWithinPillar, toInput } from './checklist.ts';

const PILLAR_VALUES = PILLARS.map((p) => p.value);
const a = (pillar: string, score: number | null, weight = 1, extra: Partial<ScoreInput> = {}): ScoreInput => ({
  pillar,
  score,
  isNotApplicable: false,
  weight,
  isCritical: false,
  ...extra,
});

test('pillar percent weights scores and ignores N/A, like the server', () => {
  assert.equal(pillarPercent([a('sort', 5, 2), a('sort', 0, 1), a('sort', null, 3, { isNotApplicable: true })]), 67);
  assert.equal(pillarPercent([a('sort', null, 1, { isNotApplicable: true })]), null);
});

test('rounding is half up', () => {
  assert.equal(roundHalfUp(22.5), 23);
  assert.equal(pillarPercent([a('sort', 3, 3), a('sort', 0, 5)]), 23);
});

test('band edges and the critical cap', () => {
  assert.equal(bandFor(59, 80, 60), 'poor');
  assert.equal(bandFor(60, 80, 60), 'needs_work');
  assert.equal(bandFor(80, 80, 60), 'good');
  const perfect = PILLAR_VALUES.map((p) => a(p, 5));
  for (const score of [2, 4]) {
    const capped = previewScore([...perfect, a('shine', score, 1, { isCritical: true })], PILLAR_VALUES, 80, 60);
    assert.equal(capped.band, 'needs_work');
    assert.equal(capped.cappedByCritical, true);
  }
  assert.equal(previewScore([...perfect, a('shine', 5, 3, { isCritical: true })], PILLAR_VALUES, 80, 60).band, 'good');
  assert.equal(previewScore([], PILLAR_VALUES, 80, 60).totalPct, null);
});

test('photo numbers parse from what auditors write', () => {
  assert.deepEqual(parsePhotoNumbers('3, 4'), [3, 4]);
  assert.deepEqual(parsePhotoNumbers('P3 p5;P3'), [3, 5]);
  assert.deepEqual(parsePhotoNumbers('none'), []);
  assert.equal(formatPhotoNumbers([1, 12]), 'P1, P12');
});

test('dropped files sort by file time, then name', () => {
  const files = [
    { name: 'b.jpg', lastModified: 2 },
    { name: 'c.jpg', lastModified: 1 },
    { name: 'a.jpg', lastModified: 2 },
  ];
  assert.deepEqual(sortDroppedFiles(files).map((f) => f.name), ['c.jpg', 'a.jpg', 'b.jpg']);
  assert.equal(isAcceptedPhotoFile({ name: 'IMG_1.HEIC', type: '' }), true);
  assert.equal(isAcceptedPhotoFile({ name: 'report.pdf', type: 'application/pdf' }), false);
});

test('keyboard keys map to entry actions', () => {
  assert.deepEqual(entryKeyAction('4'), { kind: 'score', score: 4 });
  assert.deepEqual(entryKeyAction('6'), { kind: 'none' });
  assert.deepEqual(entryKeyAction('n'), { kind: 'not_applicable' });
  assert.deepEqual(entryKeyAction('Enter'), { kind: 'next' });
  assert.deepEqual(entryKeyAction('Enter', true), { kind: 'previous' });
});

test('submit blockers mirror the server rules', () => {
  const answers = [
    { id: 1, score: null, isNotApplicable: false, photoRule: 'on_low' },
    { id: 2, score: 2, isNotApplicable: false, photoRule: 'on_low' },
    { id: 3, score: 5, isNotApplicable: false, photoRule: 'always' },
    { id: 4, score: null, isNotApplicable: true, photoRule: 'always' },
  ];
  assert.equal(photoNeeded(answers[1], 2), true);
  assert.equal(photoNeeded(answers[3], 2), false);
  const blockers = submitBlockers(answers, [{ answerId: 3, kind: 'general' }], {
    photoThreshold: 2,
    overviewRequired: true,
    walkDate: null,
  });
  assert.deepEqual(blockers, { unanswered: [1], needPhoto: [2], needsOverview: true, needsWalkDate: true, nothingScored: false });
  assert.equal(isSubmittable(blockers), false);
  assert.deepEqual(blockerLines(blockers), ['1 check to score', '1 answer needs a photo', 'Overview photo missing', 'Walk date missing']);
});

test('items group by pillar in the fixed order', () => {
  const groups = groupByPillar([{ pillar: { value: 'shine' } }, { pillar: 'sort' }]);
  assert.deepEqual(groups.map((g) => g.items.length), [1, 0, 1, 0, 0]);
  assert.equal(pillarLabel('set_in_order'), 'Set in order');
});

test('checks are numbered down the pillars as on the sheet', () => {
  const numbers = checkNumbers([
    { id: 10, pillar: { value: 'shine' } },
    { id: 11, pillar: { value: 'sort' } },
    { id: 12, pillar: { value: 'sort' } },
  ]);
  assert.deepEqual([...numbers.entries()], [[11, 1], [12, 2], [10, 3]]);
});

test('an audit opens on its entry screen until scored, then on its report', () => {
  assert.equal(openAuditPath({ id: 4, status: { value: 'in_progress' }, entry_mode: { value: 'paper' } }), '/five-s/audits/4/enter');
  assert.equal(openAuditPath({ id: 4, status: { value: 'in_progress' }, entry_mode: { value: 'live' } }), '/five-s/audits/4');
  assert.equal(openAuditPath({ id: 4, status: { value: 'submitted' } }), auditPath(4, 'report'));
  assert.equal(openAuditPath({ id: 4, status: { value: 'scheduled' }, entry_mode: { value: 'paper' } }), '/five-s/audits/4');
});

const editRows = [
  { ...emptyCheck('shine'), prompt: ' Floor ' },
  { ...emptyCheck('sort'), prompt: 'Unused items' },
  { ...emptyCheck('shine'), prompt: 'Bench top' },
];

test('checklist editor sends checks in pillar order and trims text', () => {
  assert.deepEqual(
    toInput(editRows).map((check) => [check.pillar, check.prompt]),
    [
      ['sort', 'Unused items'],
      ['shine', 'Floor'],
      ['shine', 'Bench top'],
    ],
  );
});

test('checklist editor moves a check only within its pillar', () => {
  const moved = moveWithinPillar(editRows, editRows[2].key, -1);
  assert.deepEqual(moved.map((check) => check.prompt), ['Bench top', 'Unused items', ' Floor ']);
  assert.deepEqual(moveWithinPillar(editRows, editRows[1].key, -1), editRows);
});

test('two quick edits of one check build on each other and are sent one at a time', async () => {
  const sent: AnswerBody[] = [];
  const release: (() => void)[] = [];
  const queue = new AnswerSaveQueue((_id, body) => {
    sent.push(body);
    return new Promise<void>((resolve) => release.push(resolve));
  });
  const onScreen = { score: null, is_not_applicable: false, remark: '' };
  const first = queue.save(7, onScreen, { remark: 'cable on the floor' });
  // The screen still shows the old answer when the score is pressed.
  void queue.save(7, onScreen, { score: 5 });
  void queue.save(7, onScreen, { score: 2 });
  assert.equal(sent.length, 1);
  release[0]();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(sent[1], { score: 2, is_not_applicable: false, remark: 'cable on the floor' });
  assert.equal(sent.length, 2);
  release[1]();
  assert.equal(await first, true);
  assert.equal(await queue.settled(), true);
});

test('a failed edit is kept: submit sends it again and stops while it is still not saved', async () => {
  const sent: AnswerBody[] = [];
  let online = false;
  const queue = new AnswerSaveQueue(async (_id, body) => {
    sent.push(body);
    if (!online) throw new Error('offline');
  });
  const onScreen = { score: 3, is_not_applicable: false, remark: '' };
  assert.equal(await queue.save(1, onScreen, { remark: 'dusty' }), false);
  assert.equal(await queue.settled(), false);
  online = true;
  assert.equal(await queue.settled(), true);
  assert.deepEqual(sent.at(-1), { score: 3, is_not_applicable: false, remark: 'dusty' });
  assert.equal(sent.length, 3);
  assert.equal(await queue.settled(), true);
  assert.equal(sent.length, 3);
});

test('the next edit of a check takes its failed one along', async () => {
  const sent: AnswerBody[] = [];
  const queue = new AnswerSaveQueue(async (_id, body) => {
    sent.push(body);
    if (sent.length === 1) throw new Error('offline');
  });
  const onScreen = { score: null, is_not_applicable: false, remark: '' };
  await queue.save(1, onScreen, { remark: 'dusty' });
  assert.equal(await queue.save(1, onScreen, { score: 4 }), true);
  assert.deepEqual(sent[1], { score: 4, is_not_applicable: false, remark: 'dusty' });
});

test('N/A clears the score and a score clears nothing but N/A', () => {
  const base = { score: 4, is_not_applicable: false, remark: 'ok' };
  assert.deepEqual(mergeAnswer(base, { isNotApplicable: true }), { score: null, is_not_applicable: true, remark: 'ok' });
  assert.deepEqual(mergeAnswer({ ...base, score: null, is_not_applicable: true }, { score: 1, isNotApplicable: false }), { score: 1, is_not_applicable: false, remark: 'ok' });
});

test('an audit with every check N/A cannot be submitted', () => {
  const na = { id: 1, score: null, isNotApplicable: true, photoRule: 'on_low' };
  const blockers = submitBlockers([na], [], { photoThreshold: 2, overviewRequired: false, walkDate: '2026-12-01' });
  assert.equal(isSubmittable(blockers), false);
  assert.deepEqual(blockerLines(blockers), ['Score at least one check']);
});

test('the first problem is the first in checklist order', () => {
  const blockers = { unanswered: [9], needPhoto: [4], needsOverview: false, needsWalkDate: false, nothingScored: false };
  assert.equal(firstProblem([2, 4, 9], blockers), 4);
  assert.equal(firstProblem([2], blockers), null);
});

test('uploads on their way or failed hold the submit back', () => {
  assert.equal(uploadLine([]), null);
  assert.equal(uploadLine([{ state: 'uploading' }, { state: 'queued' }]), '2 photos are uploading');
  assert.equal(uploadLine([{ state: 'uploading' }, { state: 'failed' }]), '1 photo not uploaded: retry or dismiss');
});

test('score meanings follow the scoring rule on the sheet', () => {
  assert.equal(scoreMeaning(5, 'on_low', 2), 'No problems');
  assert.equal(scoreMeaning(2, 'on_low', 2), 'Three problems; needs a photo');
  assert.equal(scoreMeaning(0, 'never', 2), 'Five or more problems');
  assert.equal(scoreMeaning(5, 'always', 2), 'No problems; needs a photo');
  assert.equal(photoRuleText('never', 4), '');
  assert.equal(photoRuleText('on_low', 4), 'Photo needed if there is a problem');
  assert.equal(photoRuleText('on_low', 2), 'Photo needed if score is 2 or less');
  assert.equal(photoRuleText('always', 2), 'Photo always needed');
});

test('a scanned label opens exactly one place, never a near match', () => {
  const match = (type: string, id: number, kind: string, name = `Place ${id}`) =>
    ({ type: { value: type, label: type }, match: { value: kind, label: kind }, resource: { id, uid: `u${id}`, name }, sku: `SKU-${id}`, context: '' });

  assert.deepEqual(placeFromLookup([match('room', 1, 'prefix'), match('bench', 2, 'sku_exact')], 'SKU-2'), { place: { type: 'bench', id: 2, name: 'Place 2' } });
  assert.deepEqual(placeFromLookup([match('station', 3, 'uid_exact', '')], 'u3'), { place: { type: 'station', id: 3, name: 'SKU-3' } });
  // The SKU printed on the label wins over another place that happens to be named the same.
  assert.deepEqual(placeFromLookup([match('room', 4, 'name_exact'), match('bench', 5, 'sku_exact')], 'X'), { place: { type: 'bench', id: 5, name: 'Place 5' } });
  assert.match((placeFromLookup([match('room', 6, 'sku_exact'), match('bench', 7, 'sku_exact')], 'X') as { message: string }).message, /2 places/);
  assert.match((placeFromLookup([match('room', 8, 'contains')], 'X') as { message: string }).message, /No room, station or bench/);
  assert.match((placeFromLookup([], 'X') as { message: string }).message, /No room, station or bench/);
});
