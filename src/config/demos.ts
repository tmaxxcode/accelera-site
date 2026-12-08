/*
  The portfolio: one fictional demo site per industry, each at /examples/<slug>/ (noindex, built on
  DemoLayout). /work/, Who We Help and the homepage strip all read this list.
  `ready: false` hides a demo from the portfolio until its page ships.
*/
export type ContactMode = 'call' | 'quote' | 'book';

export interface Demo {
  slug: string;
  brand: string;
  industry: string;
  mode: ContactMode;
  summary: string;
  /** Background and accent, for the portfolio card frame. */
  bg: string;
  accent: string;
  ready: boolean;
}

export const contactModes: Record<ContactMode, string> = {
  call: 'Call for service',
  quote: 'Request a quote',
  book: 'Book an appointment',
};

export const demos: Demo[] = [
  { slug: 'hvac', brand: 'Lantern Hill Climate Co.', industry: 'HVAC', mode: 'call', summary: 'A heat pump that comes apart as you scroll, with a heat-or-cool switch.', bg: '#0C2B33', accent: '#8FCDE3', ready: true },
  { slug: 'plumbing', brand: 'Kettle Creek Plumbing', industry: 'Plumbing', mode: 'call', summary: 'A pipe manifold that assembles as you scroll.', bg: '#EEF1F5', accent: '#1F3FA8', ready: true },
  { slug: 'electrical', brand: 'Ampere & Oak Electric', industry: 'Electrical', mode: 'quote', summary: 'A breaker panel with live current running the wires.', bg: '#0F1B35', accent: '#1FD1F9', ready: true },
  { slug: 'mobile-mechanic', brand: 'Driveway Mobile Mechanic', industry: 'Auto repair', mode: 'book', summary: 'An exploded brake assembly and a diagnostic scan.', bg: '#121A2B', accent: '#C8F048', ready: true },
  { slug: 'roofing', brand: 'Stonegable Roofing', industry: 'Roofing', mode: 'quote', summary: 'Every layer of a roof system, lifted apart.', bg: '#252B31', accent: '#DA9468', ready: true },
  { slug: 'remodeling', brand: 'Walnut & Plaster', industry: 'Remodeling', mode: 'quote', summary: 'A kitchen goes from blueprint to finished.', bg: '#EBDFD3', accent: '#5A3E2B', ready: true },
  { slug: 'landscaping', brand: 'Birchwood Grounds', industry: 'Landscaping and snow', mode: 'quote', summary: 'One yard through summer, fall and snow.', bg: '#E4EADF', accent: '#3F5B3A', ready: true },
  { slug: 'tree-service', brand: 'Ringmark Tree Care', industry: 'Tree service', mode: 'call', summary: 'A trunk cross-section whose rings tell the story.', bg: '#2A2421', accent: '#E3A72F', ready: true },
  { slug: 'cleaning', brand: 'Clearwater Home Care', industry: 'House cleaning', mode: 'book', summary: 'Glass bubbles you can pop and a before-and-after wipe.', bg: '#F1F9FA', accent: '#0F6C73', ready: true },
  { slug: 'barber', brand: 'Lake & Lather Barber Co.', industry: 'Barber shop', mode: 'book', summary: 'A chrome barber pole and a booking flow.', bg: '#4E1A20', accent: '#C9A35B', ready: true },
];
