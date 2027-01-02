import { act, fireEvent, render, screen } from '@testing-library/react';
import ErrorNotice from '../src/components/ErrorNotice';

const axiosFailure = (message: string, response?: { status: number }) =>
  Object.assign(new Error(message), { isAxiosError: true, response });

describe('ErrorNotice', () => {
  test.each([
    [
      axiosFailure('Network Error'),
      'Not saved on this phone yet',
      'Connect to load your trips.',
      'asleep',
    ],
    [
      axiosFailure('Request failed with status code 500', { status: 500 }),
      "Your trips won't load right now",
      'Trailblzrs is having trouble. Try again in a minute.',
      'fixing',
    ],
    [
      new Error('Request failed with status code 418'),
      "Couldn't load your trips",
      'Check your connection, then try again.',
      'unplugged',
    ],
  ])('says what happened and what to do for %s', (error, title, body, cat) => {
    const onRetry = jest.fn();
    const { container } = render(
      <ErrorNotice
        subject='your trips'
        error={error}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(body)).toBeInTheDocument();
    expect(screen.queryByText(/status code|Network Error/)).toBeNull();
    expect(container.querySelector(`[data-cat="${cat}"]`)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test('leaves focus alone when the user moved elsewhere before it closes', async () => {
    const page = (failed: boolean) => (
      <>
        <h1 tabIndex={-1}>Explore parks</h1>
        <input aria-label='Search' />
        {failed && (
          <ErrorNotice
            subject='parks'
            error={new Error('down')}
            onRetry={jest.fn()}
          />
        )}
      </>
    );
    const { rerender } = render(page(true));
    const search = screen.getByRole('textbox', { name: 'Search' });
    search.focus();

    await act(async () => rerender(page(false)));

    expect(search).toHaveFocus();
  });
});
