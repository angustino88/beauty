import test from 'node:test';
import assert from 'node:assert/strict';
import { asSentence, isDocumentExists, isUploaded, uploadProblem } from './documents.ts';
import type { AssistantDocument, AssistantLibrary } from './types.ts';

const document = (name: string, source: AssistantDocument['source'] = 'upload'): AssistantDocument => ({
  name, title: name, source, size_bytes: 1, modified_at: '2026-12-26T00:00:00+00:00', page_count: null, is_used: true, problem: null,
});
const library: AssistantLibrary = {
  documents: [], can_upload: true, max_file_bytes: 20 * 1024 * 1024, accepted_extensions: ['.md', '.docx', '.pdf'],
};

test('a file is checked against what the server accepts', () => {
  assert.equal(uploadProblem({ name: 'Rules.PDF', size: 20 * 1024 * 1024 }, library), null);
  assert.match(uploadProblem({ name: 'rules.pdf', size: 20 * 1024 * 1024 + 1 }, library) ?? '', /larger than 20 MB/);
  assert.match(uploadProblem({ name: 'rules.doc', size: 1 }, library) ?? '', /\.md, \.docx, \.pdf/);
  assert.ok(uploadProblem({ name: 'pdf', size: 1 }, library));
  assert.ok(uploadProblem({ name: '.pdf', size: 1 }, library));
});

test('replacing is asked for uploads only, whatever way the accents are written', () => {
  const documents = [document('Nội quy.md'), document('policy.md', 'folder')];
  assert.ok(isUploaded('Nội quy.md'.normalize('NFD'), documents));
  assert.ok(!isUploaded('policy.md', documents));
});

test('the "already exists" answer is recognised', () => {
  assert.ok(isDocumentExists({ status: 409, data: { error: { code: 'document_exists', message: 'x' } } }));
  assert.ok(!isDocumentExists({ status: 409, data: { error: { code: 'uploads_disabled' } } }));
  assert.ok(!isDocumentExists({ status: 'FETCH_ERROR', error: 'x' }));
  assert.ok(!isDocumentExists(null));
});

test('server reasons read as sentences', () => {
  assert.equal(asSentence('the PDF holds no text'), 'The PDF holds no text.');
  assert.equal(asSentence('Done.'), 'Done.');
  assert.equal(asSentence(''), '');
});
