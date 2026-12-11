/*
  The website's map: one list drives the nav, the footer, the sitemap and llms.txt.
  /lp/* landing pages are NOT here on purpose: they are noindex ad pages.
*/

export interface PageEntry {
  path: string;
  title: string;
  /* One line for the footer, llms.txt and link cards. */
  summary: string;
  group: 'main' | 'service' | 'trade' | 'company';
}

export const pages: PageEntry[] = [
  { path: '/', title: 'Home', summary: 'Websites, free website previews and content packages for Twin Cities service businesses.', group: 'main' },
  {
    path: '/website-design-minnesota/',
    title: 'Websites',
    summary: 'A website built around your services, your service area and how customers reach you.',
    group: 'service',
  },
  {
    path: '/free-website-preview/',
    title: 'Free website preview',
    summary: 'Send your web address. Get a link to a preview of your new site. Free.',
    group: 'service',
  },
  {
    path: '/content-packages/',
    title: 'Content packages',
    summary: 'Monthly reel plans for your business, with 5, 13, or 20 videos per month.',
    group: 'service',
  },
  { path: '/work/', title: 'Work', summary: 'Live demo websites for fictional Twin Cities service businesses, one per industry.', group: 'main' },
  { path: '/who-we-help/', title: 'Who we help', summary: 'Website examples and trade guides for Twin Cities service businesses.', group: 'main' },
  { path: '/examples/speed-to-lead/', title: 'Speed-to-Lead demo', summary: 'Try a sample inquiry and see the customer confirmation and team routing.', group: 'main' },
  { path: '/plumbers/', title: 'Plumbers', summary: 'Websites for Twin Cities plumbers: drains, water heaters, leaks and the towns you cover.', group: 'trade' },
  { path: '/roofers/', title: 'Roofers', summary: 'Websites for Twin Cities roofers: storm damage, inspections, ice dams and new roofs.', group: 'trade' },
  { path: '/auto-repair/', title: 'Auto repair', summary: 'Websites for Twin Cities auto repair shops: the repairs you do and how to book them.', group: 'trade' },
  { path: '/contractors/', title: 'Contractors', summary: 'Websites for Twin Cities contractors: the projects you want more of, with your own photos.', group: 'trade' },
  { path: '/pricing/', title: 'Pricing', summary: 'Content package prices and how payment works.', group: 'company' },
  { path: '/how-it-works/', title: 'How it works', summary: 'One short call, we build it, you approve it.', group: 'company' },
  { path: '/about/', title: 'About', summary: 'Who runs Accelera and why it is Twin Cities only.', group: 'company' },
  { path: '/faq/', title: 'FAQ', summary: 'Straight answers to the questions owners ask most.', group: 'company' },
  { path: '/contact/', title: 'Contact', summary: 'Call, email, or ask for a free website preview.', group: 'company' },
  { path: '/privacy/', title: 'Privacy', summary: 'What we collect, why, and how to have it deleted.', group: 'company' },
];

export const nav = [
  { label: 'Services', path: '/website-design-minnesota/', children: pages.filter((p) => p.group === 'service') },
  { label: 'Who we help', path: '/who-we-help/' },
  { label: 'Work', path: '/work/' },
  { label: 'Pricing', path: '/pricing/' },
  { label: 'How it works', path: '/how-it-works/' },
  { label: 'About', path: '/about/' },
];

/* The seven-county Twin Cities metro: the only area Accelera serves. */
export const serviceArea = ['Hennepin', 'Ramsey', 'Dakota', 'Anoka', 'Washington', 'Scott', 'Carver'];

export const business = {
  name: 'Accelera',
  founder: 'Tyler Maxwell',
  description:
    'Accelera builds websites, makes free website previews and makes short videos for service businesses in the Twin Cities metro of Minnesota.',
};
