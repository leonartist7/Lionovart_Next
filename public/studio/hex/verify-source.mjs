import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {assembleStages} from './shaders.js';

const readLocal = name => readFile(new URL(name, import.meta.url));
const sha = data => createHash('sha256').update(data).digest('hex');
const index = JSON.parse(await readLocal('source-index.json'));
const pack = await readLocal('motion-vector.vs');
assert.equal(sha(pack), index.packedSha256, 'Deployed shader bank');
const original = process.argv[2] && await readFile(process.argv[2]);
if (original) assert.equal(sha(original), index.sourceSha256, 'Original showcase bank');

const registry = pack.toString('utf8').split('{@}');
assert.equal(registry.shift(), '');
assert.equal(registry.length, Object.keys(index.modules).length * 2);
for (const [name, entry] of Object.entries(index.modules)) {
  assert.equal(registry.shift(), name);
  const body = Buffer.from(registry.shift(), 'utf8');
  assert.equal(sha(body), entry.sha256, name);
  if (original) assert.deepEqual(body, original.subarray(entry.startByte, entry.endByteExclusive), name);
}
const stages = assembleStages(pack.toString('utf8'));
for (const [stage, hash] of Object.entries(index.desktopWebGL2ShaderSha256)) {
  assert.equal(sha(stages[stage]), hash, 'Fixture ' + stage + ' stage');
}
console.log('Verified all eight modules and both WebGL 2 fixture stages'
  + (original ? ' against the supplied showcase bank.' : '.'));
