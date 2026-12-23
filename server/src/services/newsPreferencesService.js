import { Category, Location, User } from '../models/index.js';
import { badRequest, notFound } from '../utils/errors.js';

export const newsPreferencesService = {
  async save(userId, preferences) {
    const [state, district, categories] = await Promise.all([
      Location.findOne({ _id: preferences.stateId, type: 'STATE', isActive: true }),
      Location.findOne({ _id: preferences.districtId, type: 'DISTRICT', parentId: preferences.stateId, isActive: true }),
      Category.find({ _id: { $in: preferences.categoryIds }, isActive: true }),
    ]);
    if (!state || !district) throw badRequest('Please choose an available state and a district within that state.');
    if (categories.length !== preferences.categoryIds.length) throw badRequest('Some selected categories are no longer available. Please update your selection.');
    const user = await User.findByIdAndUpdate(userId, {
      $set: { newsPreferences: { ...preferences, completedAt: new Date() } },
    }, { new: true, runValidators: true });
    if (!user) throw notFound('User not found.');
    return user;
  },

};
