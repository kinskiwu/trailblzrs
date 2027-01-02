import { useState } from 'react';
import { getConfig, render, screen } from '@testing-library/react';
import LoadMoreParks from '../src/components/LoadMoreParks';

const nextFocusMove = () =>
  new Promise((resolve) => {
    document.addEventListener('focusin', resolve, { once: true });
  });

const ListWithFailedLastPage = () => {
  const [hasFailed, setHasFailed] = useState(true);
  return (
    <>
      <h1 tabIndex={-1}>Explore</h1>
      <LoadMoreParks
        loaded={hasFailed ? 12 : 24}
        total={24}
        pagesLoaded={hasFailed ? 1 : 2}
        hasNextPage={hasFailed}
        isFetchingNextPage={false}
        isLoadMoreError={hasFailed}
        error={new Error('Network Error')}
        onLoadMore={() => Promise.resolve().then(() => setHasFailed(false))}
      />
    </>
  );
};

test('a retry that loads the last page moves focus to the end line, not the page heading', async () => {
  // act() and fake timers run effects early, which hides a heading that takes focus first.
  jest.useRealTimers();
  render(<ListWithFailedLastPage />);
  const retry = screen.getByRole('button', { name: 'Try again' });
  retry.focus();
  const focusMoved = nextFocusMove();

  await getConfig().asyncWrapper(async () => {
    retry.click();
    await focusMoved;
  });

  expect(screen.getByText("That's all 24 parks")).toHaveFocus();
});
