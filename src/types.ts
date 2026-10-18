export type Edition = 'kenya' | 'international' | 'all';

export type Category = 
  | 'All'
  | 'Kenya'
  | 'Counties'
  | 'National'
  | 'US'
  | 'World'
  | 'Politics'
  | 'Business'
  | 'Health'
  | 'Entertainment'
  | 'Sports'
  | 'Tech'
  | 'Travel';

export interface Article {
  id: string;
  title: string;
  excerpt: string;
  content?: string[];
  imageUrl: string;
  category: Category;
  edition: 'kenya' | 'international' | 'both';
  timeAgo: string;
  author?: string;
  readTime?: string;
  isHero?: boolean;
  isBreaking?: boolean;
  shares?: number;
}

export interface VideoItem {
  id: string;
  title: string;
  category: string;
  duration: string;
  thumbnailUrl: string;
  videoUrl: string;
  views: string;
  isLive?: boolean;
  isReel?: boolean; // 9:16 vertical short
  author: string;
}

export interface AudioItem {
  id: string;
  title: string;
  host: string;
  duration: string;
  published: string;
  audioUrl: string;
  category: string;
  coverUrl: string;
  description: string;
}

export interface AdUnit {
  id: string;
  slotType: 'leaderboard' | 'native-card' | 'sidebar-banner' | 'video-preroll';
  sponsorName: string;
  headline: string;
  tagline: string;
  ctaText: string;
  ctaLink: string;
  imageUrl?: string;
  cpm: string;
  estimatedImpressions: string;
}
