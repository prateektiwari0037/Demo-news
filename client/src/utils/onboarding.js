export const idOf = (value) => String(value?._id || value || '');
export const initialNewsPreferences = (user, language = 'hi') => ({
  language: user?.newsPreferences?.language || language,
  stateId: idOf(user?.newsPreferences?.stateId),
  districtId: idOf(user?.newsPreferences?.districtId),
  categoryIds: (user?.newsPreferences?.categoryIds || []).map(idOf),
});
export const toggleFavourite = (ids, id) => ids.includes(id)
  ? ids.filter((value) => value !== id)
  : [...ids, id];

export const onboardingDestination = (_role, requestedPath) =>
  typeof requestedPath === 'string' && /^\/news\/[^/]+$/.test(requestedPath)
    ? requestedPath
    : '/';

export const hasCompletedNewsPreferences = (user) =>
  Boolean(user?.newsPreferences?.completedAt);
