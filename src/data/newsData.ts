import { Article, VideoItem, AudioItem, AdUnit } from '../types';

export const HERO_ARTICLES: Article[] = [
  // CENTER MAIN HERO
  {
    id: 'hero-1',
    title: "Kenya's young talent powers a brighter future",
    excerpt: "From innovation hubs to global opportunities, a new generation of Kenyans is reshaping the country's growth story and setting tech benchmarks across Africa.",
    imageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1200&q=80',
    category: 'Kenya',
    edition: 'kenya',
    timeAgo: '3h ago',
    author: 'Derrick Otieno',
    readTime: '4 min read',
    isHero: true,
    shares: 1420,
    content: [
      "In the bustling co-working spaces of Nairobi's Kilimani and Westlands, young developers, product designers, and social entrepreneurs are forging solutions that span fintech, green energy, and agri-tech.",
      "Kenya's digital economy now contributes over 7.7% of GDP, driven primarily by youth-led startups leveraging mobile money infrastructure and artificial intelligence.",
      "'We are no longer just consumers of global tech; we are building tools that Silicon Valley and European firms license,' says 26-year-old software architect Faith Mwangi during the recent Nairobi Tech Summit.",
      "Government initiatives, coupled with private angel syndicates, have channeled over $350 million into youth innovations this year alone."
    ]
  },

  // LEFT COLUMN STORIES
  {
    id: 'left-1',
    title: "Kenya rolls out KSh 1 trillion infrastructure plan to drive economic growth",
    excerpt: "The government says the ambitious plan will create jobs, improve transport and boost regional trade across all 47 counties.",
    imageUrl: 'https://images.unsplash.com/photo-1610484826967-09c5720778c7?auto=format&fit=crop&w=800&q=80',
    category: 'Kenya',
    edition: 'kenya',
    timeAgo: '2h ago',
    author: 'Britney Kamadi',
    readTime: '3 min read',
    shares: 890,
    content: [
      "The National Treasury has unveiled a comprehensive KSh 1 trillion capital projects master plan targeted at expanding the standard gauge railway, dualing high-volume arterial highways, and developing smart logistics terminals.",
      "Cabinet Secretary for Transport emphasized that local contractors will be prioritized to guarantee direct cash injection into Kenyan households and construction supply chains."
    ]
  },
  {
    id: 'left-2',
    title: "Nairobi on high alert as heavy rains trigger flash floods",
    excerpt: "Authorities have issued a warning to residents in low-lying areas as more rain is expected in the coming days.",
    imageUrl: 'https://images.unsplash.com/photo-1515694346937-94d85e41e6f0?auto=format&fit=crop&w=800&q=80',
    category: 'Kenya',
    edition: 'kenya',
    timeAgo: '4h ago',
    author: 'Editorial Desk',
    readTime: '2 min read',
    isBreaking: true,
    shares: 2150,
    content: [
      "The Kenya Meteorological Department has cautioned of torrential downpours in Nairobi, Central Rift, and Lake Victoria basin over the next 72 hours.",
      "Emergency disaster management units have been deployed along Mbagathi Way, South C, and Nairobi River tributaries to assist motorists and stranded commuters."
    ]
  },

  // CENTER SUB-GRID (3 CARDS UNDER HERO)
  {
    id: 'sub-1',
    title: "New health program to improve maternal care across counties",
    excerpt: "Universal health initiatives expand clinical ultrasound and emergency obstetrics to remote county health centers.",
    imageUrl: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=600&q=80',
    category: 'Health',
    edition: 'kenya',
    timeAgo: '5h ago',
    author: 'Health Desk',
    readTime: '3 min read',
    content: [
      "Council of Governors in partnership with the Ministry of Health has commissioned 240 specialized maternal care mobile clinics targeting high maternal mortality regions."
    ]
  },
  {
    id: 'sub-2',
    title: "Kenya's digital creators find new ways to earn and build brands",
    excerpt: "Monetization features and brand creator funds unlock sustainable digital livelihoods for young videographers.",
    imageUrl: 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?auto=format&fit=crop&w=600&q=80',
    category: 'Tech',
    edition: 'both',
    timeAgo: '6h ago',
    author: 'Tech Reporter',
    readTime: '4 min read',
    content: [
      "Short-form video platforms including TikTok and YouTube Shorts have expanded direct ad-revenue sharing to Kenyan creators with bank and M-Pesa payouts."
    ]
  },
  {
    id: 'sub-3',
    title: "Diani remains Africa's top beach destination in 2025",
    excerpt: "White sand coastlines and eco-luxury resorts retain global travel supremacy at World Travel Awards.",
    imageUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80',
    category: 'Travel',
    edition: 'both',
    timeAgo: '8h ago',
    author: 'Travel & Lifestyle',
    readTime: '3 min read',
    content: [
      "Kwale County tourism officials celebrated as Diani Beach scooped the prestigious Leading Beach Destination in Africa award for the ninth consecutive year."
    ]
  },

  // RIGHT COLUMN STORIES
  {
    id: 'right-1',
    title: "Trump announces new tariffs on key imports, sparking global market reaction",
    excerpt: "The move is expected to impact trade relations and raise concerns among international allies and developing markets.",
    imageUrl: 'https://images.unsplash.com/photo-1540910419892-4a36d2c3266c?auto=format&fit=crop&w=800&q=80',
    category: 'US',
    edition: 'international',
    timeAgo: '5h ago',
    author: 'Global Bureau',
    readTime: '5 min read',
    shares: 1100,
    content: [
      "Washington has signaled sudden adjustments to customs duties on international electronics and steel, triggering rapid currency volatility across European and Asian bourses."
    ]
  },
  {
    id: 'right-2',
    title: "Harambee Stars keep AFCON qualification hopes alive",
    excerpt: "Kenya's national team secures vital win in a thrilling match against Nigeria to remain in prime contention.",
    imageUrl: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=800&q=80',
    category: 'Sports',
    edition: 'kenya',
    timeAgo: '7h ago',
    author: 'Sports Editor',
    readTime: '3 min read',
    shares: 3400,
    content: [
      "A dramatic 88th-minute header sent Kasarani Stadium into absolute jubilation as Harambee Stars sealed a historic 2-1 victory over the Super Eagles."
    ]
  },
  {
    id: 'right-3',
    title: "Kenyan artistes dominate international stage at global awards",
    excerpt: "Afrobeats and Gengetone fusion acts earn multiple Grammy and AFRIMA nominations this season.",
    imageUrl: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=800&q=80',
    category: 'Entertainment',
    edition: 'both',
    timeAgo: '9h ago',
    author: 'Entertainment Desk',
    readTime: '2 min read',
    shares: 1850,
    content: [
      "Kenyan music producers and vocalists are enjoying historic Spotify streaming spikes across Europe and the US as East African sounds captivate new audiences."
    ]
  }
];

// ADDITIONAL LOCAL & GLOBAL STORIES (FOR BELOW-THE-FOLD FEEDS)
export const KENYA_LOCAL_STORIES: Article[] = [
  {
    id: 'kl-1',
    title: "CBK licenses 29 more digital lenders as total registered fintechs reach 281",
    excerpt: "Central Bank of Kenya continues enforcing stringent consumer privacy and interest rate disclosures.",
    imageUrl: 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=600&q=80',
    category: 'Business',
    edition: 'kenya',
    timeAgo: '1h ago',
    author: 'Business Desk',
    readTime: '3 min'
  },
  {
    id: 'kl-2',
    title: "ODM announces October 31 Jacaranda rally as Nairobi political battle intensifies",
    excerpt: "Parties mobilize grassroot supporters across all 17 sub-counties ahead of key county assemblies debate.",
    imageUrl: 'https://images.unsplash.com/photo-1541872703-74c5e44368f9?auto=format&fit=crop&w=600&q=80',
    category: 'Politics',
    edition: 'kenya',
    timeAgo: '3h ago',
    author: 'Derrick Otieno',
    readTime: '4 min'
  },
  {
    id: 'kl-3',
    title: "Suspect arrested as 12 suspected stolen electricity meters recovered in Kawangware",
    excerpt: "Kenya Power security team works with DCI detectives to bust illegal token reselling ring.",
    imageUrl: 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=600&q=80',
    category: 'Counties',
    edition: 'kenya',
    timeAgo: '4h ago',
    author: 'Counties Desk',
    readTime: '2 min'
  },
  {
    id: 'kl-4',
    title: "Personal and household loans dominate Kenya's commercial bank credit in 2025",
    excerpt: "CBK report indicates rising reliance on mobile overdrafts and unsecured salary advances.",
    imageUrl: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=600&q=80',
    category: 'Business',
    edition: 'kenya',
    timeAgo: '6h ago',
    author: 'Economic Watch',
    readTime: '3 min'
  },
  {
    id: 'kl-5',
    title: "CBK releases new exchange rates: US Dollar trades steady at KSh 129.76",
    excerpt: "Foreign exchange reserves climb above 4.2 months of import cover following strong diaspora remittances.",
    imageUrl: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=600&q=80',
    category: 'Business',
    edition: 'kenya',
    timeAgo: '7h ago',
    author: 'Markets Team',
    readTime: '2 min'
  }
];

export const INTERNATIONAL_STORIES: Article[] = [
  {
    id: 'intl-1',
    title: "Netflix cuts about 1,000 corporate jobs as global streaming competition intensifies",
    excerpt: "Subscription video giants pivot towards ad-supported tiers and live sports broadcasting.",
    imageUrl: 'https://images.unsplash.com/photo-1574375927938-d5a98e8ffe85?auto=format&fit=crop&w=600&q=80',
    category: 'World',
    edition: 'international',
    timeAgo: '2h ago',
    author: 'Britney Kamadi',
    readTime: '3 min'
  },
  {
    id: 'intl-2',
    title: "AI investment fears put pressure on Silicon Valley tech stocks as debt concerns mount",
    excerpt: "Wall Street analysts question whether trillion-dollar compute center builds can deliver near-term returns.",
    imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80',
    category: 'Tech',
    edition: 'international',
    timeAgo: '4h ago',
    author: 'Silicon Valley Desk',
    readTime: '4 min'
  },
  {
    id: 'intl-3',
    title: "Manchester City edge Ipswich 3-2 to maintain perfect Premier League start",
    excerpt: "Haaland fires another brace in thrilling comeback at Etihad Stadium.",
    imageUrl: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=600&q=80',
    category: 'Sports',
    edition: 'international',
    timeAgo: '5h ago',
    author: 'Football Bureau',
    readTime: '3 min'
  },
  {
    id: 'intl-4',
    title: "Elon Musk unveils Tesla next-generation prototype engineered for brief flight assist",
    excerpt: "Cold gas thruster package promised for roadster model aiming for late 2026 test track debut.",
    imageUrl: 'https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=600&q=80',
    category: 'Tech',
    edition: 'international',
    timeAgo: '7h ago',
    author: 'Auto Tech Wire',
    readTime: '3 min'
  }
];

export const TICKER_HEADLINES = [
  "Kenya's new KSh 1T infrastructure plan announced",
  "Nairobi floods alert: Met department cautions residents",
  "East Africa cross-border trade surges by 18%",
  "Kenya Shilling remains resilient at KSh 129.70 to USD",
  "Competency-Based Education reforms table new senior school rules",
  "Harambee Stars keep AFCON 2027 qualification momentum alive",
  "CBK licenses 29 digital credit providers"
];

export const VIDEO_ITEMS: VideoItem[] = [
  {
    id: 'v-1',
    title: "Inside Nairobi's Silicon Savannah: How Gen-Z Engineers Are Building Africa's Next Unicorns",
    category: "Special Documentary",
    duration: "12:45",
    thumbnailUrl: "https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1000&q=80",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    views: "248K views",
    isLive: true,
    author: "iPulse24 Investigations"
  },
  {
    id: 'v-2',
    title: "Nairobi Expressway Expansion: Complete Route Tour & Commuter Impact Analysis",
    category: "Infrastructure",
    duration: "08:12",
    thumbnailUrl: "https://images.unsplash.com/photo-1590486803833-1c5dc8ddd4c8?auto=format&fit=crop&w=600&q=80",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    views: "189K views",
    author: "Transport Desk"
  },
  {
    id: 'v-3',
    title: "Exclusive: Behind the Scenes with Kenya's AFCON Football Squad in Camp",
    category: "Sports Pulse",
    duration: "06:30",
    thumbnailUrl: "https://images.unsplash.com/photo-1518091043644-c1d4457512c6?auto=format&fit=crop&w=600&q=80",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    views: "94K views",
    author: "iPulse Sports"
  },
  {
    id: 'v-reel-1',
    title: "3 Street foods you MUST try in Old Town Mombasa! #Shorts",
    category: "iPulse Reel (9:16)",
    duration: "0:58",
    thumbnailUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=600&q=80",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
    views: "520K views",
    isReel: true,
    author: "@ipulse.24 TikTok"
  }
];

export const AUDIO_TRACKS: AudioItem[] = [
  {
    id: 'audio-1',
    title: "iPulse24 Daily: 2-Minute Morning Kenya Briefing",
    host: "Britney Kamadi",
    duration: "02:18",
    published: "Today • 6:00 AM",
    category: "Daily Briefing",
    coverUrl: "https://images.unsplash.com/photo-1478737270239-2f02b77fc618?auto=format&fit=crop&w=400&q=80",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    description: "The top 5 stories you need before starting your workday: Shilling stability, Expressway upgrades, and fuel prices."
  },
  {
    id: 'audio-2',
    title: "State of the Nation: Deconstructing the KSh 1T Infrastructure Blueprint",
    host: "Derrick Otieno",
    duration: "18:42",
    published: "Yesterday",
    category: "Deep Dive Podcast",
    coverUrl: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=400&q=80",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
    description: "Economists join iPulse24 to break down where the money will come from and whether county contractors will actually benefit."
  },
  {
    id: 'audio-3',
    title: "Nairobi Tech Pulse: Why Kenyan Startups are Raising Despite Global Winter",
    host: "Faith Mwangi",
    duration: "14:10",
    published: "2 days ago",
    category: "Tech & Venture",
    coverUrl: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=400&q=80",
    audioUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
    description: "Conversations with early-stage Kenyan founders securing seed rounds in fintech, clean tech, and agri-logistics."
  }
];

// Neutral iPulse24 house copy shown in ad slots until AdSense is approved or a direct sponsor is booked.
export const SAMPLE_ADS: Record<string, AdUnit> = {
  topLeaderboard: {
    id: 'house-top-leaderboard',
    slotType: 'leaderboard',
    sponsorName: 'Advertise on iPulse24',
    headline: 'Reach Kenya & Global Readers',
    tagline: 'Put your brand in front of a mobile-first audience across all 47 counties and beyond.',
    ctaText: 'Advertise Here',
    ctaLink: '#',
    cpm: '$6.50',
    estimatedImpressions: '280,000 / day'
  },
  inFeedNative: {
    id: 'house-in-feed',
    slotType: 'native-card',
    sponsorName: 'iPulse24 Partnerships',
    headline: 'Advertise on iPulse24 — Reach Kenya & Global Readers',
    tagline: 'Native in-feed placements that sit alongside our top stories. Book a campaign in minutes.',
    ctaText: 'Book a Campaign',
    ctaLink: '#',
    imageUrl: 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80',
    cpm: '$8.20',
    estimatedImpressions: '195,000 / day'
  },
  mobileSlimBanner: {
    id: 'house-mobile-slim',
    slotType: 'leaderboard',
    sponsorName: 'Advertise on iPulse24',
    headline: 'Your brand here — reach readers on the go',
    tagline: 'Mobile banner placements across Kenya & global editions.',
    ctaText: 'Advertise',
    ctaLink: '#',
    cpm: '$5.00',
    estimatedImpressions: '450,000 / day'
  }
};
