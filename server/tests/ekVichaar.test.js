import { describe, expect, it } from 'vitest';
import { ekVichaarReviewSchema, ekVichaarSchema } from '../src/validators/schemas.js';

describe('Ek Vichaar validation', () => {
  it('accepts a reader contribution with the required title and thought', () => {
    const result = ekVichaarSchema.safeParse({
      title: 'A reader thought',
      thought: 'This is a reader contribution for review.',
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty thoughts and review notes longer than the allowed limit', () => {
    expect(ekVichaarSchema.safeParse({ title: 'Title here', thought: '' }).success).toBe(false);
    expect(ekVichaarReviewSchema.safeParse({ reviewNote: 'x'.repeat(1001) }).success).toBe(false);
  });
});
