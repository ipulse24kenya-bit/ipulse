import type { StaticPageId } from './router';

export const BRAND = {
  tagline: 'At the heart of every story',
  copyright: '© 2026 iPulse24. All Rights Reserved. Property of Destiny Advertising Limited.',
  aboutCopy:
    'iPulse24 is a digital news platform bringing you the stories, people and ideas shaping Kenya, Africa and the world. We cover breaking news, politics, business, entertainment, sports, technology, lifestyle and more — delivering timely, engaging and relevant stories for a digital-first audience.',
} as const;

/** Verified parent-company publisher details. */
export const PUBLISHER = {
  name: 'Destiny Advertising Limited',
  address: 'Zarafa Towers, 3rd Floor, Kilimani, Nairobi',
  fullAddress: 'Zarafa Towers, 3rd Floor, Kilimani, Nairobi, Kenya',
  phone: '+254 700 029 360',
  phoneHref: 'tel:+254700029360',
  email: 'info@destinyadvertising.org',
} as const;

/** Exact social URLs scraped from https://www.ipulse24.com/. */
export const SOCIAL_LINKS = {
  facebook: 'https://www.facebook.com/ipulse24.ke',
  instagram: 'https://www.instagram.com/ipulse24.ke',
  tiktok: 'https://www.tiktok.com/@ipulse24.ke?lang=en',
  x: 'https://x.com/ipulse24_ke',
  youtube: 'https://www.youtube.com/@ipulse24',
} as const;

/**
 * Contact addresses shown on /contact and /privacy-policy.
 * Advertising uses the verified parent-company mailbox; unconfirmed newsroom desk mailboxes are marked below.
 */
export const CONTACT = {
  // UNCONFIRMED: newsroom desk mailbox — swap once confirmed on ipulse24.com
  editorial: 'editor@ipulse24.com',
  // UNCONFIRMED: newsroom desk mailbox — swap once confirmed on ipulse24.com
  tips: 'tips@ipulse24.com',
  advertising: PUBLISHER.email,
  // UNCONFIRMED: newsroom privacy mailbox — swap once confirmed on ipulse24.com
  privacy: 'privacy@ipulse24.com',
  city: 'Nairobi, Kenya',
} as const;

export const POLICY_UPDATED = '13 December 2026';

export const PAGE_META: Record<StaticPageId, { path: string; title: string; description: string }> = {
  about: {
    path: '/about',
    title: 'About iPulse24',
    description: 'Who we are, what we cover across Kenya and the world, and the newsroom standards behind every iPulse24 story.',
  },
  contact: {
    path: '/contact',
    title: 'Contact iPulse24',
    description: 'Reach the iPulse24 editorial desk, send a news tip, or ask about advertising and partnerships.',
  },
  privacy: {
    path: '/privacy-policy',
    title: 'Privacy & Cookie Policy',
    description: 'How iPulse24 collects, uses and protects your data, including reader accounts, saved stories, analytics and Google AdSense cookies.',
  },
};
