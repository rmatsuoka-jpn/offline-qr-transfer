import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
assert.equal(createHash('sha256').update('abc').digest('hex'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
console.log('environment smoke test passed: Node and SHA-256');
