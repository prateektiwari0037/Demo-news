import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Category } from '../models/index.js';

const PRD_CATEGORIES = [
  { name: 'Local News', nameHindi: 'स्थानीय समाचार', slug: 'local', displayOrder: 1 },
  { name: 'State News', nameHindi: 'प्रदेश', slug: 'state', displayOrder: 2 },
  { name: 'National', nameHindi: 'राष्ट्रीय', slug: 'national', displayOrder: 3 },
  { name: 'International', nameHindi: 'अंतरराष्ट्रीय', slug: 'international', displayOrder: 4 },
  { name: 'Politics', nameHindi: 'राजनीति', slug: 'politics', displayOrder: 5 },
  { name: 'Crime', nameHindi: 'अपराध', slug: 'crime', displayOrder: 6 },
  { name: 'Business', nameHindi: 'व्यापार', slug: 'business', displayOrder: 7 },
  { name: 'Education', nameHindi: 'शिक्षा', slug: 'education', displayOrder: 8 },
  { name: 'Employment', nameHindi: 'रोजगार', slug: 'employment', displayOrder: 9 },
  { name: 'Sports', nameHindi: 'खेल', slug: 'sports', displayOrder: 10 },
  { name: 'Entertainment', nameHindi: 'मनोरंजन', slug: 'entertainment', displayOrder: 11 },
  { name: 'Technology', nameHindi: 'टेक्नोलॉजी', slug: 'technology', displayOrder: 12 },
  { name: 'Health', nameHindi: 'स्वास्थ्य', slug: 'health', displayOrder: 13 },
  { name: 'Agriculture', nameHindi: 'कृषि', slug: 'agriculture', displayOrder: 14 },
  { name: 'Religion and Culture', nameHindi: 'धर्म एवं संस्कृति', slug: 'religion-culture', displayOrder: 15 },
  { name: 'Lifestyle', nameHindi: 'जीवनशैली', slug: 'lifestyle', displayOrder: 16 },
  { name: 'Environment', nameHindi: 'पर्यावरण', slug: 'environment', displayOrder: 17 },
  { name: 'Opinion', nameHindi: 'विचार', slug: 'opinion', displayOrder: 18 },
  { name: 'Automobile', nameHindi: 'ऑटोमोबाइल', slug: 'automobile', displayOrder: 19 },
];

const seedCategories = async () => {
  await connectDatabase();
  let created = 0;
  for (const cat of PRD_CATEGORIES) {
    const res = await Category.updateOne(
      { slug: cat.slug },
      { $setOnInsert: { ...cat, isActive: true, showInNavigation: true } },
      { upsert: true }
    );
    if (res.upsertedCount) created += 1;
  }
  console.log(`Categories seed complete. Total PRD categories: ${PRD_CATEGORIES.length}, newly created: ${created}`);
  await disconnectDatabase();
};

seedCategories().catch((err) => {
  console.error('Category seed failed:', err);
  process.exit(1);
});
