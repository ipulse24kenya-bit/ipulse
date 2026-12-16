import type { Category } from '../types';

/** The navbar category tabs — also the fixed category list in the admin Article Editor. */
export const NAV_CATEGORIES: Exclude<Category, 'All'>[] = [
  'Kenya',
  'Africa',
  'US',
  'World',
  'Politics',
  'Business',
  'Health',
  'Entertainment',
  'Sports',
  'Tech',
  'Travel',
];

/** Footer section labels that differ from the stored category value. */
export const CATEGORY_ALIASES: Record<string, Category> = {
  Technology: 'Tech',
};
