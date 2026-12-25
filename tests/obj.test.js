import assert from 'node:assert/strict';
import test from 'node:test';

import { createPortableObj } from '../src/exports.js';

test('rotates OBJ positions and normals into the Y-up basis', () => {
  const source = [
    '# Z-up scene, meters',
    'o front_wall',
    'v 1.2500 -2.5 3.75',
    'v -4 +2e-2 3 1.0 0.5 0.25',
    '\tvn\t0 1\t0',
    'vn 0 0 1',
    'vt 0.1 0.2',
    'f 1/1/1 2/1/2 3/1/1',
    '',
  ].join('\r\n');
  const expected = [
    '# Z-up scene, meters',
    'o front_wall',
    'v 1.2500 3.75 2.5',
    'v -4 3 -2e-2 1.0 0.5 0.25',
    '\tvn\t0 0\t-1',
    'vn 0 1 -0',
    'vt 0.1 0.2',
    'f 1/1/1 2/1/2 3/1/1',
    '',
  ].join('\r\n');

  const result = createPortableObj(new TextEncoder().encode(source));
  assert.equal(new TextDecoder().decode(result), expected);
});
