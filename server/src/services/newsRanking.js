import mongoose from 'mongoose';

const objectId = (value) => value && mongoose.isValidObjectId(value)
  ? new mongoose.Types.ObjectId(String(value)) : null;

export const newsRankingStages = (preferences = {}) => {
  const categories = (preferences.categoryIds || []).map(objectId).filter(Boolean);
  const district = objectId(preferences.districtId);
  const state = objectId(preferences.stateId);
  return [
    { $addFields: {
      favouriteRank: { $cond: [{ $in: ['$categoryId', categories] }, 1, 0] },
      locationRank: { $cond: [district ? { $eq: ['$locationId', district] } : false, 2,
        { $cond: [state ? { $eq: ['$stateId', state] } : false, 1, 0] }] },
    } },
    { $sort: { favouriteRank: -1, locationRank: -1, publishedAt: -1, _id: -1 } },
  ];
};
