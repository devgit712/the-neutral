// Central site settings. Update SITE_URL when the production domain changes.
export const SITE_NAME = 'The Neutral';
export const SITE_TAGLINE = 'Independent news, clear context, and the stories that matter.';
export const SITE_DESCRIPTION = 'The Neutral covers world news, Africa, politics, business, technology, science, health, sport and culture.';
export const SITE_URL = 'https://the-neutral.davidodenniyi.workers.dev';
export const CONTACT_EMAIL = ''; // Add a monitored editorial contact address before launch.
export const CATEGORIES = [
  'World', 'Africa', 'Politics', 'Business', 'Technology', 'Science',
  'Health', 'Sports', 'Entertainment', 'Opinion',
];
// Paste only the verification token from Google Search Console, if using meta-tag verification.
export const GOOGLE_VERIFICATION = '';

// Drop-down menu groups. A group page also shows everything in its sub-groups.
export const MENU: { name: string; items: string[]; also?: string[] }[] = [
  { name: 'Business and Economy', items: ['Economy', 'Technology', 'Industry', 'Money', 'Energy', 'Capital Market'], also: ['Business'] },
  { name: 'Editorial Opinion', items: ['Feature', 'Analysis', 'Explainer', 'Fact check'], also: ['Opinion'] },
  { name: 'Entertainment', items: ['Celebrities', 'TV Shows', 'Movies', 'Music'] },
  { name: 'World', items: ['Africa', 'US', 'Europe', 'Asia'] },
  { name: 'Facts and Lifehacks', items: ['Celebrity Biographies', 'Guides', 'Stories', 'Fashion and Style', 'People', 'Family Relationships'] },
  { name: 'Sports', items: ['Football', 'Athletics', 'Boxing'] },
  { name: 'Politics', items: [] },
  { name: 'Education', items: [] },
];
