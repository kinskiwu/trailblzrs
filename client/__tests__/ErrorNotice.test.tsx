import { fireEvent, render, screen, within } from '@testing-library/react';
import ErrorNotice from '../src/components/ErrorNotice';

const axiosFailure = (message: string, response?: { status: number }) =>
  Object.assign(new Error(message), { isAxiosError: true, response });

describe('ErrorNotice', () => {
  test.each([
    [
      axiosFailure('Network Error'),
      'Not saved on this phone yet',
      'Connect to load your trips.',
    ],
    [
      axiosFailure('Request failed with status code 500', { status: 500 }),
      "Your trips won't load right now",
      'Trailblzrs is having trouble. Try again in a minute.',
    ],
    [
      new Error('Request failed with status code 418'),
      "Couldn't load your trips",
      'Check your connection, then try again.',
    ],
  ])('says what happened and what to do for %s', (error, title, body) => {
    const onRetry = jest.fn();
    render(
      <ErrorNotice
        subject='your trips'
        error={error}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(body)).toBeInTheDocument();
    expect(screen.queryByText(/status code|Network Error/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledTimes(1);

    const { container } = render(
      <ErrorNotice
        subject='your trips'
        error={error}
        onRetry={onRetry}
        titleRef={() => {}}
      />,
    );

    expect(within(container).queryByRole('alert')).toBeNull();
  });
});
