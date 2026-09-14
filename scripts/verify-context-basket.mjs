import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { basketIssue, contextBrief, contextUrl, contextZip, createContextText, createContextFile, safeContextFilename } from '../app/context-basket-model.ts';

assert.equal(contextUrl('javascript:alert(1)'), null);
assert.equal(contextUrl('file:///secret.txt'), null);
assert.equal(contextUrl('https://name:password@example.com'), null);
assert.equal(contextUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1');
assert.throws(() => createContextText('  '));
assert.throws(() => createContextText('x'.repeat(20001)));
const text = createContextText('테스트 문장\n참고 데이터'), link = createContextText('https://example.com/reference');
assert.equal(text.kind, 'text'); assert.equal(link.kind, 'link'); assert.equal(link.text, '');
const file = await createContextFile(new File(['a'.repeat(21000)], 'notes.txt', { type:'text/plain' }));
assert.equal(file.text.length, 20000); assert.equal(file.blob.size, 21000); assert.equal(file.truncated, true);
const image = await createContextFile(new File([new Uint8Array([1,2,3])], 'photo.png', { type:'image/png' }));
assert.equal(image.kind, 'image');
const svg = await createContextFile(new File(['<svg onload="alert(1)"/>'], 'unsafe.svg', { type:'image/svg+xml' }));
assert.equal(svg.kind, 'file'); assert.equal(svg.text, '');
await assert.rejects(createContextFile(new File([new Uint8Array(10*1024*1024+1)], 'too-large.bin')));
assert.ok(basketIssue(Array.from({ length:31 }, () => text)));
assert.ok(basketIssue(Array.from({ length:6 }, () => ({ ...text, blob:new Blob([new Uint8Array(10*1024*1024)]) }))));
const excluded = { ...text, id:'excluded', title:'NEVER EXPORT', text:'PRIVATE EXCLUDED', included:false };
const brief = contextBrief([{ ...text, note:'메모', scope:'검토 범위' }, excluded, link, image], '차이를 비교해 주세요');
assert.ok(brief.includes('차이를 비교해 주세요')); assert.ok(brief.includes('검토 범위'));
assert.ok(brief.includes('3-photo.png')); assert.ok(!brief.includes('PRIVATE EXCLUDED')); assert.ok(!brief.includes('NEVER EXPORT'));
assert.ok(brief.includes('본문은 자동 수집하지 않았습니다')); assert.ok(brief.includes('원본을 직접 첨부'));
assert.equal(safeContextFilename('../../secret.txt'), '__.._secret.txt');

// Validate exported bytes and UTF-8 filenames with an independent ZIP reader.
const temporary = mkdtempSync(join(tmpdir(), 'nova-context-test-'));
try {
  const zip = contextZip([{ name:'작업요청.txt', bytes:new TextEncoder().encode(brief) }, { name:'3-photo.png', bytes:new Uint8Array(await image.blob.arrayBuffer()) }]);
  const path = join(temporary, 'context.zip'); writeFileSync(path, new Uint8Array(await zip.arrayBuffer()));
  const result = execFileSync('unzip', ['-t', path], { encoding:'utf8' });
  assert.match(result, /No errors detected/);
  assert.deepEqual(execFileSync('unzip', ['-p', path, '3-photo.png']), Buffer.from([1,2,3]));
  // macOS's older unzip doesn't match UTF-8 names reliably, but honors glob extraction.
  assert.equal(execFileSync('unzip', ['-p', path, '*.txt'], { encoding:'utf8' }), brief);
  const raw = new Uint8Array(await zip.arrayBuffer()), header = new DataView(raw.buffer);
  assert.equal(header.getUint16(6, true), 0x800);
  assert.equal(new TextDecoder().decode(raw.slice(30, 30 + header.getUint16(26, true))), '작업요청.txt');
} finally { rmSync(temporary, { recursive:true }); }
console.log('Context basket: URL safety, limits, previews, inclusion, briefing, original bytes and ZIP verified.');
