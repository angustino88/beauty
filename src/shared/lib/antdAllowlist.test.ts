import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { antdAllowlist } from '../../../eslint.antd-allowlist.js';

// Same shape the lint rule blocks: a static or dynamic import of antd, antd/* or @ant-design/*.
const antdImport = /(?:from|import)\s*\(?\s*['"](?:antd|antd\/[^'"]+|@ant-design\/[^'"]+)['"]/;

test('the antd allowlist names only files that still import antd', () => {
  const stale = antdAllowlist.filter((file) => !existsSync(file) || !antdImport.test(readFileSync(file, 'utf8')));
  assert.deepEqual(stale, [], 'These files no longer import antd (or are gone): delete their lines from eslint.antd-allowlist.js');
});

test('the antd allowlist has no duplicates', () => {
  assert.equal(new Set(antdAllowlist).size, antdAllowlist.length);
});

test('ESLint blocks static and lazy Ant imports outside the allowlist', async () => {
  const { ESLint } = await import('eslint');
  const eslint = new ESLint();
  async function guards(code: string, filePath = 'src/new-page.tsx') {
    const [result] = await eslint.lintText(code, { filePath });
    return result.messages.filter(({ ruleId }) => ruleId?.startsWith('no-restricted-'));
  }
  for (const name of ['antd', 'antd/es/button', '@ant-design/icons']) {
    assert.equal((await guards(`import '${name}'`)).length, 1);
    assert.equal((await guards(`import('${name}')`)).length, 1);
  }
  assert.deepEqual(await guards("import('antd')", antdAllowlist[0]), []);
  assert.deepEqual(await guards("import('antd-helper')"), []);
});
