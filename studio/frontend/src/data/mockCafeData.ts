import type { AnalyzeResponse } from '../types/clarityflow';

export const SAMPLE_CAFE_REQUEST = `Hey team! We're launching a new web app for our neighborhood spot, Bean & Leaf Cafe.

We definitely need an online menu where customers can browse espresso drinks, matcha, and pastries with clear pricing and dietary tags (vegan, gluten-free). Customers should be able to place pickup orders and choose a 15-minute pickup time slot.

For payments, we want full Stripe and Apple Pay integration at checkout so people can pay ahead. Actually, wait—our store manager mentioned we should keep it cash-only at the counter for now to avoid processing fees, so let's make sure we figure that out.

We'd also love some kind of loyalty points system, maybe 1 point per dollar, though we're not sure yet if points expire or how rewards are redeemed. Oh, and we need it to feel super fast and modern on mobile, and we'll need an admin view for baristas to mark orders as ready.

Can we launch this in 3 weeks? Let us know what else you need from us!`;

function span(quote: string): { verbatim_quote: string; start_offset: number; end_offset: number } {
  const start = SAMPLE_CAFE_REQUEST.indexOf(quote);
  return {
    verbatim_quote: quote,
    start_offset: start,
    end_offset: start >= 0 ? start + quote.length : -1,
  };
}

function conflictSpan(quote: string) {
  const start = SAMPLE_CAFE_REQUEST.indexOf(quote);
  return {
    text: quote,
    start_offset: start,
    end_offset: start >= 0 ? start + quote.length : null,
  };
}

export const MOCK_CAFE_RESPONSE: AnalyzeResponse = {
  readiness_score: 58,
  readiness_status: 'Needs Clarification',
  conflicts: [
    {
      id: 'CONF-01',
      title: 'Contradictory Payment Requirement',
      description:
        'The request asks for full Stripe & Apple Pay online checkout, but later states the store manager wants cash-only at the counter.',
      requirement_ids: ['REQ-03', 'REQ-04'],
      quotes: [
        conflictSpan('full Stripe and Apple Pay integration at checkout so people can pay ahead'),
        conflictSpan('keep it cash-only at the counter for now to avoid processing fees'),
      ],
    },
  ],
  requirements: [
    {
      id: 'REQ-01',
      title: 'Online Menu with Dietary Tags',
      description:
        'Display espresso drinks, matcha, and pastries with clear pricing and vegan/gluten-free dietary tags.',
      status: 'confirmed',
      ...span('online menu where customers can browse espresso drinks, matcha, and pastries with clear pricing and dietary tags (vegan, gluten-free)'),
      was_downgraded: false,
    },
    {
      id: 'REQ-02',
      title: 'Scheduled 15-Minute Pickup Slots',
      description:
        'Allow customers to place pickup orders and select a 15-minute pickup time window.',
      status: 'confirmed',
      ...span('place pickup orders and choose a 15-minute pickup time slot'),
      was_downgraded: false,
    },
    {
      id: 'REQ-03',
      title: 'Barista Order Readiness Admin View',
      description:
        'Provide an admin/barista dashboard to view incoming orders and mark them as ready for pickup.',
      status: 'confirmed',
      ...span('an admin view for baristas to mark orders as ready'),
      was_downgraded: false,
    },
    {
      id: 'REQ-04',
      title: 'Checkout Payment Method (Stripe/Apple Pay vs. Cash-Only)',
      description:
        'Auto-downgraded from Confirmed because the client contradicted online Stripe/Apple Pay checkout with cash-only at the counter.',
      status: 'unclear',
      ...span('full Stripe and Apple Pay integration at checkout so people can pay ahead'),
      was_downgraded: true,
      downgrade_reason: 'Conflicting statement: "cash-only at the counter for now"',
    },
    {
      id: 'REQ-05',
      title: 'Loyalty Points & Redemption Rules',
      description:
        'Client wants a loyalty system (~1 point per dollar) but expiration policy and reward redemption rules are undecided.',
      status: 'unclear',
      ...span('some kind of loyalty points system, maybe 1 point per dollar, though we\'re not sure yet if points expire or how rewards are redeemed'),
      was_downgraded: false,
    },
    {
      id: 'REQ-06',
      title: '3-Week Launch Scope & Authentication',
      description:
        'No mention of customer login/accounts (required for loyalty points), order notification channels (SMS/email), or menu CMS.',
      status: 'missing',
      verbatim_quote: null,
      start_offset: null,
      end_offset: null,
      was_downgraded: false,
    },
  ],
  brief: [
    {
      id: 'BRIEF-01',
      label: 'Project Overview',
      content:
        'Build a mobile-first web application for Bean & Leaf Cafe enabling customers to browse the menu and schedule pickup orders.',
      is_tbc: false,
    },
    {
      id: 'BRIEF-02',
      label: 'Core Confirmed Scope',
      content:
        '1. Interactive menu (espresso, matcha, pastries) with pricing and vegan/gluten-free tags.\n2. Pickup ordering with 15-minute time slot selection.\n3. Barista admin view to mark orders as ready.',
      is_tbc: false,
    },
    {
      id: 'BRIEF-03',
      label: 'Payment Processing',
      content: 'To be confirmed: Resolve Stripe/Apple Pay online checkout vs. cash-only at counter.',
      is_tbc: true,
    },
    {
      id: 'BRIEF-04',
      label: 'Loyalty Program',
      content: 'To be confirmed: Define point expiration, redemption tiers, and customer account requirements.',
      is_tbc: true,
    },
  ],
  checklist: [
    {
      id: 'CHK-01',
      requirement_id: 'REQ-01',
      description: 'Menu catalog UI with category filters and vegan/gluten-free badges',
      completed: false,
    },
    {
      id: 'CHK-02',
      requirement_id: 'REQ-02',
      description: 'Pickup cart & 15-minute time slot selector',
      completed: false,
    },
    {
      id: 'CHK-03',
      requirement_id: 'REQ-03',
      description: 'Barista order queue view with "Mark as Ready" status toggle',
      completed: false,
    },
  ],
  clarification_questions: [
    {
      id: 'Q-01',
      priority: 'P1',
      requirement_id: 'REQ-04',
      question:
        'Should MVP checkout support online payments (Stripe/Apple Pay), cash-only at pickup, or both?',
      context: 'Blocks checkout architecture and payment gateway integration.',
    },
    {
      id: 'Q-02',
      priority: 'P1',
      requirement_id: 'REQ-06',
      question:
        'Do customers need accounts/login for MVP, and how should they be notified when an order is ready (SMS, email, or in-app)?',
      context: 'Required to scope authentication and notification services within the 3-week timeline.',
    },
    {
      id: 'Q-03',
      priority: 'P2',
      requirement_id: 'REQ-05',
      question:
        'For the loyalty program, do points expire, and what is the exact reward redemption threshold (e.g., 50 points = free drink)?',
      context: 'Needed before implementing loyalty ledger logic.',
    },
    {
      id: 'Q-04',
      priority: 'P3',
      requirement_id: 'REQ-01',
      question:
        'Will baristas/managers update menu items and prices via an admin CMS, or is a static menu acceptable for launch?',
      context: 'Helps confirm whether menu CRUD is needed for the 3-week launch.',
    },
  ],
};
