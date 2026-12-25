import test from 'node:test';
import assert from 'node:assert/strict';
import { displayProductRating } from './productRating.js';

test('only a product with a valid positive rating gets a star badge', () => {
  assert.equal(displayProductRating('5.0'), '5.0');
  assert.equal(displayProductRating('4.25'), '4.3');
  for (const value of [0, '0.0', null, '', undefined, 'bad', -1, 6]) assert.equal(displayProductRating(value), null);
});
