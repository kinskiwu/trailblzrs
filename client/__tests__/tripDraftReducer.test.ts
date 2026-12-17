import {
  EMPTY_DRAFT,
  tripDraftReducer,
} from '../src/contexts/tripDraftReducer';

describe('tripDraftReducer', () => {
  test('parkAdded appends the pick once', () => {
    const once = tripDraftReducer(EMPTY_DRAFT, {
      type: 'parkAdded',
      parkId: 'yose',
    });
    const twice = tripDraftReducer(once, { type: 'parkAdded', parkId: 'yose' });

    expect(once.picks).toEqual(['yose']);
    expect(twice).toBe(once);
  });

  test('parkRemoved drops the pick', () => {
    const draft = { picks: ['yose', 'seki'] };

    expect(
      tripDraftReducer(draft, { type: 'parkRemoved', parkId: 'yose' }).picks,
    ).toEqual(['seki']);
  });

  test('picksCleared returns the empty draft', () => {
    expect(
      tripDraftReducer({ picks: ['yose'] }, { type: 'picksCleared' }),
    ).toBe(EMPTY_DRAFT);
  });
});
