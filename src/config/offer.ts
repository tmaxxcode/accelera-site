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
  phoneDisplay: { value: '(763) 501-0211', approved: true, note: 'Business number purchased (P3).' },
  phoneHref: { value: 'tel:+17635010211', approved: true },
  // Real inbox (2026-12-02): Name.com forwards hello@accelera.studio to Tyler's mailbox; replies go out through Brevo.
  email: { value: 'hello@accelera.studio', approved: true, note: 'Forwarding tested 2026-12-02; sending through Brevo set up, first send pending.' },
  privacyUrl: { value: '/privacy/', approved: true, note: 'Privacy page approved per L-3.' },
} satisfies Record<string, Term>;

export const prices = {
  site: { value: '$1,497 one time', approved: true, note: 'Approved per AL.md Current facts.' },

  payment: { value: 'Half to start. Half when you approve the site.', approved: true },
} satisfies Record<string, Term>;

export const showSitePrice = true;
export const audit = { value: 'Free website audit', approved: true };
export const carousels = { value: 'Available on request', approved: true };
const speedToLeadSectionId = 'speed-to-lead';
export const speedToLead = {
  name: 'Speed-to-Lead',
  sectionId: speedToLeadSectionId,
  href: `/website-design-minnesota/#${speedToLeadSectionId}`,
  inquiryHref: `mailto:${contact.email.value}?subject=${encodeURIComponent('Speed-to-Lead inquiry')}&body=${encodeURIComponent('Business name:\nCurrent website (if any):\nWhere website requests go today:\n')}`,
} as const;
/*
  Monthly reel plans approved by Tyler on 2026-12-02. The website-bundle rate is computed here
  (contentBundleDiscount % off the reel plan only, never the website) so every page shows the same numbers.
*/
export const contentBundleDiscount = 20;
/* The 13 reel formats. Growth gets one of each; Pro gets all 13 plus campaign reels and owner-footage edits. */
export const reelFormats = [
  '3D cutaway explainer',
  'Exploded-view teardown',
  'First-person journey',
  'Microscopic CGI',
  'Animated myth test',
  'Miniature reenactment',
  'CGI product reveal',
  'Cinematic brand trailer',
  'Project case study',
  'Customer review spotlight',
  'Booking walkthrough',
  'Seasonal campaign ad',
  'Local business spotlight',
] as const;
/* What comes with every reel, and with every package. */
export const reelDeliverables = ['A vertical export', 'A cover image', 'Ready-to-post copy'] as const;
export const packageExtras = ['A suggested posting order'] as const;
export const contentPackages = [
  { id: 'starter', name: 'Monthly Starter', reels: 5, monthlyPrice: 249, includes: ['Five reels selected around your goals and the material you have'], approved: true },
  { id: 'growth', name: 'Monthly Growth', reels: 13, monthlyPrice: 797, includes: ['One reel in each of our 13 formats'], approved: true },
  { id: 'pro', name: 'Monthly Pro', reels: 20, monthlyPrice: 999, includes: ['All 13 Growth formats', 'Five more campaign reels', 'Two edits of your own footage or approved business assets'], approved: true },
].map((plan) => ({
  ...plan,
  price: `$${plan.monthlyPrice} a month`,
  websitePrice: `$${(plan.monthlyPrice * (100 - contentBundleDiscount) / 100).toFixed(2)} a month`,
}));
export const contentTerms = [
  { value: 'Three-month minimum on monthly plans', approved: true },
  { value: 'Two rounds of revisions per reel', approved: true },
] satisfies Term[];

/* Monthly retainer tiers — recurring revenue, not one-time builds. From the Selling Websites transcript:
   monthly pricing works better than one-time fees; even one extra customer per month pays for the service. */
export const retainerTiers = [
  { name: 'Hosting & Maintenance', price: '$175 a month', includes: ['Mobile-responsive site', 'Hosting & security', 'Basic updates', 'SSL'], tier: 1 },
  { name: 'Lead Capture + Automation', price: '$397 a month', includes: ['Everything in tier 1', 'Contact forms & email capture', 'Simple CRM tracking', 'Automated follow-ups'], tier: 2 },
  { name: 'Full Marketing Automation', price: '$1,497 a month', includes: ['Everything in tier 2', 'Booking systems & dashboards', 'Email campaigns', 'Analytics & integrations'], tier: 3 },
] as const;

/* The free preview is the foot-in-door: build a working mockup first, ask for money after. */
export const freePreview = { value: 'Free website preview', approved: true };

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
