/*
  Everything on the page that is a business commitment or a contact detail lives here.
  Anything with approved: false renders with a visible "Placeholder" tag.
  When Tyler approves an item, change its value and set approved: true. Nothing else needs editing.

  Release guard: building with PUBLIC_RELEASE=true fails while any item is unapproved,
  so placeholder prices, terms or contact details cannot be deployed by accident.
*/

export interface Term {
  value: string;
  approved: boolean;
  note?: string;
}

export const contact = {
  // Placeholder: 555-01xx numbers are reserved for fiction and cannot ring anyone.
  phoneDisplay: { value: '(612) 555-0100', approved: true, note: 'Business number purchased (P3).' },
  phoneHref: { value: 'tel:+16125550100', approved: true },
  // Real inbox (2026-12-02): Name.com forwards hello@accelera.studio to Tyler's mailbox; replies go out through Brevo.
  email: { value: 'hello@accelera.studio', approved: true, note: 'Forwarding tested 2026-12-02; sending through Brevo set up, first send pending.' },
  privacyUrl: { value: '/privacy/', approved: true, note: 'Privacy page approved per L-3.' },
} satisfies Record<string, Term>;

export const prices = {
  site: { value: '$1,497 one time', approved: true, note: 'Approved per AL.md Current facts.' },

  payment: { value: 'Half to start. Half when you approve the site.', approved: true },
} satisfies Record<string, Term>;

export const showSitePrice = false;
export const audit = { value: 'Free website audit', approved: true };
export const carousels = { value: 'Available on request', approved: true };
/* Content packages: V-1, approved by Tyler 2026-11-16 (01-COMPANY/4-video-offer/PACKAGES.md). */
export const contentPackages = [
  { id: 'launch-kit', name: 'Launch Kit', price: '$995 one time', includes: ['Your intro and end card', 'A name card for your own phone clips', 'Three ads', 'Each in tall, square and Google profile sizes'], approved: true },
  { id: 'starter', name: 'Starter', price: '$397 a month', includes: ['Four new videos a month'], approved: true },
  { id: 'growth', name: 'Growth', price: '$797 a month', includes: ['Eight new videos a month', 'Two of your phone clips edited'], approved: true },
  { id: 'site-plus-launch-kit', name: 'Site + Launch Kit', price: '$2,247 one time', includes: ['Your new website', 'The Launch Kit'], approved: true },
] as const;
export const contentTerms = [
  { value: 'Three-month minimum on monthly plans', approved: true },
  { value: 'Two rounds of changes per video', approved: true },
] satisfies Term[];

export const terms = {
  delivery: { value: 'Live in two weeks', approved: true, note: 'Two-week delivery confirmed.' },

  ownership: { value: 'You own your site', approved: true, note: 'Approved per AL.md.' },
  approveFirst: { value: 'You approve the site before it goes live', approved: true, note: '"Approve before launch" is documented in MASTER Current facts.' },
  noRetainer: { value: 'No monthly retainer for search rankings', approved: true, note: 'Confirmed no SEO retainer per founder direction.' },
} satisfies Record<string, Term>;

/* The audit request: a mailto with a ready subject and a short template the owner fills in. */
export function auditMailto(): string {
  const subject = 'Website audit request';
  const body = 'Business name:\nWebsite address:\nBest phone number:\n';
  return `mailto:${contact.email.value}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/* What the free audit covers (01-COMPANY/brand-kit/AUDIT-REPORT-TEMPLATE.md). Tyler reviews every report before it goes out. */
export const auditChecks = [
  { name: 'Speed', detail: 'how fast your homepage loads on a phone, measured with Google PageSpeed' },
  { name: 'Mobile', detail: 'whether the site is easy to read and tap on a phone' },
  { name: 'Google Business Profile', detail: 'your hours, category, photos and reviews link' },
  { name: 'Contact path', detail: 'how many taps it takes a customer to call or book you' },
  { name: 'Top three fixes', detail: 'what to fix first, in plain words, even if you never hire us' },
] as const;

export function isFictionalPhone(display: string): boolean {
  return /55501\d{2}/.test(display.replace(/\D/g, ''));
}

export function unapproved(): string[] {
  const groups = { contact, prices, terms } as Record<string, Record<string, Term>>;
  const out: string[] = [];
  for (const [g, items] of Object.entries(groups)) {
    for (const [k, t] of Object.entries(items)) if (!t.approved) out.push(`${g}.${k}`);
  }
  if (isFictionalPhone(contact.phoneDisplay.value) && !out.includes('contact.phoneDisplay')) out.push('contact.phoneDisplay');
  return out;
}

export function assertReleasable(site?: URL): void {
  if (import.meta.env.PUBLIC_RELEASE !== 'true') return;
  const open = unapproved();
  // astro.config.mjs `site` feeds canonicals, the sitemap, robots, llms.txt and schema: it must be the real domain.
  if (!site || /(^|\.)example\.(com|org|net)$|\.(test|invalid|localhost|example)$|^localhost$/.test(site.hostname)) open.push('astro.config.mjs site (placeholder domain)');
  if (open.length) {
    throw new Error(`PUBLIC_RELEASE build blocked. Unapproved items (src/config/offer.ts, astro.config.mjs): ${open.join(', ')}`);
  }
}
