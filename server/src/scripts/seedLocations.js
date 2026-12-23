import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { seedLocationCatalog } from './seedLocationCatalog.js';

const seedLocations = async () => {
  await connectDatabase();
  const result = await seedLocationCatalog();
  console.log(
    `Location seed complete. States/UTs: ${result.stateCount}, districts: ${result.districtCount}, newly created: ${result.createdStates} states and ${result.createdDistricts} districts.`
  );
  await disconnectDatabase();
};

seedLocations().catch((error) => {
  console.error('Location seed failed:', error);
  process.exit(1);
});
