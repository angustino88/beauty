import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the installed dependency graph excludes Ant Design', () => {
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  const forbidden = Object.keys(lock.packages).filter(path =>
    /(?:^|\/)node_modules\/(?:antd(?:$|\/)|@ant-design\/)/.test(path),
  );
  assert.deepEqual(forbidden, []);
});

test('ESLint blocks static and lazy Ant imports', async () => {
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
  assert.deepEqual(await guards("import('antd-helper')"), []);
});
