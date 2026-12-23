import { Location } from '../models/index.js';
import { createSlug } from '../utils/strings.js';
import { INDIAN_STATES } from '../data/indiaLocations.js';

const DEMO_DISTRICT_SLUGS = new Map([
  ['Lucknow', 'lucknow'],
  ['Kanpur Nagar', 'kanpur-nagar'],
  ['Varanasi', 'varanasi'],
  ['Prayagraj', 'prayagraj'],
  ['Agra', 'agra'],
  ['Gorakhpur', 'gorakhpur'],
  ['Meerut', 'meerut'],
  ['Gautam Buddha Nagar', 'noida'],
]);

const DEMO_DISTRICT_NAMES_HINDI = {
  Lucknow: 'लखनऊ',
  'Kanpur Nagar': 'कानपुर नगर',
  Varanasi: 'वाराणसी',
  Prayagraj: 'प्रयागराज',
  Agra: 'आगरा',
  Gorakhpur: 'गोरखपुर',
  Meerut: 'मेरठ',
  'Gautam Buddha Nagar': 'गौतम बुद्ध नगर',
};

const districtNameOverrides = {
  MAUGANJ: 'Mauganj',
  Ntr: 'NTR',
};

export const getDistrictSlug = (stateName, districtName) => {
  if (stateName === 'Uttar Pradesh' && DEMO_DISTRICT_SLUGS.has(districtName)) {
    return DEMO_DISTRICT_SLUGS.get(districtName);
  }
  return `${createSlug(stateName)}-${createSlug(districtName)}`;
};

export const seedLocationCatalog = async () => {
  const stateOperations = INDIAN_STATES.map((state, index) => {
    const slug = createSlug(state.name);
    return {
      updateOne: {
        filter: { slug },
        update: {
          $setOnInsert: {
            name: state.name,
            nameHindi: state.nameHindi,
            slug,
            type: 'STATE',
            parentId: null,
            isActive: true,
            displayOrder: index + 1,
          },
        },
        upsert: true,
      },
    };
  });
  const stateWrite = await Location.bulkWrite(stateOperations, { ordered: false });
  const stateSlugs = stateOperations.map((operation) => operation.updateOne.filter.slug);
  const stateDocuments = await Location.find({ type: 'STATE', slug: { $in: stateSlugs } }).lean();
  const statesBySlug = new Map(stateDocuments.map((state) => [state.slug, state]));

  if (statesBySlug.size !== INDIAN_STATES.length) {
    throw new Error(`Location seed expected ${INDIAN_STATES.length} states, but found ${statesBySlug.size}.`);
  }

  const upState = statesBySlug.get('uttar-pradesh');
  if (!upState) throw new Error('Location seed could not find the Uttar Pradesh state.');

  await Location.updateOne(
    { slug: 'noida', name: 'Noida', type: 'DISTRICT', parentId: upState._id },
    { $set: { name: 'Gautam Buddha Nagar', nameHindi: 'गौतम बुद्ध नगर' } }
  );

  const districtOperations = [];
  for (const state of INDIAN_STATES) {
    const stateSlug = createSlug(state.name);
    const stateDocument = statesBySlug.get(stateSlug);
    for (const [index, sourceName] of state.districts.entries()) {
      const name = districtNameOverrides[sourceName] || sourceName;
      const slug = getDistrictSlug(state.name, sourceName);
      districtOperations.push({
        updateOne: {
          filter: { slug },
          update: {
            $setOnInsert: {
              name,
              nameHindi: DEMO_DISTRICT_NAMES_HINDI[sourceName] || name,
              slug,
              type: 'DISTRICT',
              parentId: stateDocument._id,
              isActive: true,
              displayOrder: index + 1,
            },
          },
          upsert: true,
        },
      });
    }
  }

  const districtWrite = await Location.bulkWrite(districtOperations, { ordered: false });
  const demoSlugs = [...DEMO_DISTRICT_SLUGS.values()];
  const demoDistrictDocuments = await Location.find({
    type: 'DISTRICT',
    slug: { $in: demoSlugs },
  }).lean();
  const demoDistricts = new Map(demoDistrictDocuments.map((district) => [district.slug, district]));

  if (demoDistricts.size !== demoSlugs.length) {
    throw new Error(`Location seed expected ${demoSlugs.length} demo districts, but found ${demoDistricts.size}.`);
  }

  return {
    stateCount: INDIAN_STATES.length,
    districtCount: districtOperations.length,
    createdStates: stateWrite.upsertedCount,
    createdDistricts: districtWrite.upsertedCount,
    statesBySlug,
    demoDistricts,
  };
};
