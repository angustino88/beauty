import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';

const ASSETS_DIR = path.resolve(process.cwd(), 'build/assets');

const BUDGETS = {
  maxEntryRawBytes: 320 * 1024,
  maxEntryGzipBytes: 85 * 1024,
  maxCssRawBytes: 260 * 1024,
  maxCssGzipBytes: 50 * 1024,
};

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(2)} kB`;
}

async function main() {
  let files;
  try {
    files = await fs.readdir(ASSETS_DIR);
  } catch {
    console.error(`Build assets not found at ${ASSETS_DIR}. Run "npm run build:app" first.`);
    process.exit(1);
  }

  const entryJs = files.find((f) => /^index-[^.]+\.js$/.test(f));
  const entryCss = files.find((f) => /^index-[^.]+\.css$/.test(f));

  if (!entryJs) {
    console.error('Could not locate main entry chunk index-*.js in build/assets.');
    process.exit(1);
  }

  const failures = [];
  const checkFile = async (label, fileName, maxRaw, maxGzip) => {
    const content = await fs.readFile(path.join(ASSETS_DIR, fileName));
    const raw = content.byteLength;
    const gzip = zlib.gzipSync(content, { level: 9 }).byteLength;
    const okRaw = raw <= maxRaw;
    const okGzip = gzip <= maxGzip;
    console.log(
      `${okRaw && okGzip ? 'PASS' : 'FAIL'}  ${label} (${fileName}): raw ${formatKb(raw)} / ${formatKb(maxRaw)} | gzip ${formatKb(gzip)} / ${formatKb(maxGzip)}`,
    );
    if (!okRaw) failures.push(`${label} raw size ${formatKb(raw)} exceeds budget ${formatKb(maxRaw)}`);
    if (!okGzip) failures.push(`${label} gzip size ${formatKb(gzip)} exceeds budget ${formatKb(maxGzip)}`);
  };

  await checkFile('Entry JS', entryJs, BUDGETS.maxEntryRawBytes, BUDGETS.maxEntryGzipBytes);
  if (entryCss) {
    await checkFile('Entry CSS', entryCss, BUDGETS.maxCssRawBytes, BUDGETS.maxCssGzipBytes);
  }

  const vendorChunks = files.filter((f) => /^vendor-[^.]+\.js$/.test(f)).sort();
  if (vendorChunks.length > 0) {
    console.log('\nVendor chunks:');
    for (const chunk of vendorChunks) {
      const content = await fs.readFile(path.join(ASSETS_DIR, chunk));
      const gzip = zlib.gzipSync(content, { level: 9 }).byteLength;
      console.log(`  - ${chunk}: raw ${formatKb(content.byteLength)} | gzip ${formatKb(gzip)}`);
    }
  }

  if (failures.length > 0) {
    console.error('\nBundle budget exceeded:\n' + failures.map((m) => `  - ${m}`).join('\n'));
    process.exit(1);
  }

  console.log('\nAll bundle size budgets passed.');
}

void main();
