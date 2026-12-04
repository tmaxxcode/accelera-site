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
  assert.equal(offer.contentBundleDiscount, 20);
  assert.deepEqual(offer.contentPackages.map(p => [p.id, p.reels, p.price, p.websitePrice, p.approved]), [
    ['starter', 5, '$249 a month', '$199.20 a month', true],
    ['growth', 13, '$797 a month', '$637.60 a month', true],
    ['pro', 20, '$999 a month', '$799.20 a month', true],
  ]);
  assert.deepEqual(offer.carousels, { value: 'Available on request', approved: true });
  assert.deepEqual(offer.audit, { value: 'Free website audit', approved: true });
  assert.equal(offer.showSitePrice, false);
});

test('reel plans: 13 formats, per-reel deliverables and terms, no retired package or internal reference', () => {
  assert.equal(offer.reelFormats.length, 13);
  assert.equal(offer.reelFormats[0], '3D cutaway explainer');
  assert.equal(new Set(offer.reelFormats).size, 13);
  assert.deepEqual([...offer.reelDeliverables], ['A vertical export', 'A cover image', 'Ready-to-post copy']);
  assert.deepEqual(offer.contentTerms.map((t) => t.value), ['Three-month minimum on monthly plans', 'Two rounds of revisions per reel']);
  const src = readFileSync(new URL('../../src/config/offer.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /launch.?kit|\$995|\$397|\$2,247|zack/i);
});

test('fictional numbers block release despite an approved flag', () => {
  assert.equal(offer.isFictionalPhone('(612) 555-0100'), true);
  assert.equal(offer.isFictionalPhone('(612) 555-0199'), true);
  assert.equal(offer.isFictionalPhone('(612) 555-0200'), false);
  const phone = offer.contact.phoneDisplay;
  assert.ok(!offer.unapproved().includes('contact.phoneDisplay'));
  const realNumber = phone.value;
  try {
    phone.value = '(612) 555-0100';
    assert.ok(offer.unapproved().includes('contact.phoneDisplay'));
  } finally {
    phone.value = realNumber;
  }
});
