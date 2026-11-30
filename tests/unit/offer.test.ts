import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as offer from '../../src/config/offer.ts';

test('retired products are absent from prices and offer source', () => {
  assert.equal('booking' in offer.prices, false);
  assert.equal('answering' in offer.prices, false);
  assert.doesNotMatch(readFileSync(new URL('../../src/config/offer.ts', import.meta.url), 'utf8'), /answering/i);
});

test('approved content package prices and offers match founder direction', () => {
  assert.deepEqual(offer.contentPackages.map(p => [p.id, p.price, p.approved]), [
    ['launch-kit', '$995 one time', true], ['starter', '$397 a month', true],
    ['growth', '$797 a month', true], ['site-plus-launch-kit', '$2,247 one time', true],
  ]);
  assert.deepEqual(offer.carousels, { value: 'Available on request', approved: true });
  assert.deepEqual(offer.audit, { value: 'Free website audit', approved: true });
  assert.equal(offer.showSitePrice, false);
});

test('fictional numbers block release despite an approved flag', () => {
  assert.equal(offer.isFictionalPhone('(612) 555-0100'), true);
  assert.equal(offer.isFictionalPhone('(612) 555-0199'), true);
  assert.equal(offer.isFictionalPhone('(612) 555-0200'), false);
  assert.ok(offer.unapproved().includes('contact.phoneDisplay'));
});
