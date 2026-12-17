import { fireEvent, render, screen, within } from '@testing-library/react';
import TripTray from '../src/components/TripTray';
import {
  TripDraftProvider,
  useTripDraft,
} from '../src/contexts/TripDraftContext';
import type { Park } from '../src/types';

const VISIT_DATE = '2025-03-10';

const PARKS: Park[] = [
  { parkId: 'arches', name: 'Arches', activities: [], topics: [] },
  { parkId: 'zion', name: 'Zion', activities: [], topics: [] },
  {
    parkId: 'bryce',
    name: 'Bryce Canyon',
    activities: [],
    topics: [],
  },
];

const onAction = jest.fn();

beforeEach(() => onAction.mockClear());

const TrayFromDraft = () => {
  const { parkSelections } = useTripDraft();
  return (
    <>
      <p data-testid='draft'>
        {parkSelections.map(({ parkId }) => parkId).join(',')}
      </p>
      <TripTray
        selected={parkSelections}
        parks={PARKS}
        visitDate={VISIT_DATE}
        onChangeDate={jest.fn()}
        actionLabel='Create trip'
        onAction={onAction}
        isBusy={false}
      />
    </>
  );
};

const renderTray = (parkIds: string[]) =>
  render(
    <TripDraftProvider
      initialSelections={parkIds.map((parkId) => ({
        parkId,
        visitDate: VISIT_DATE,
      }))}
    >
      <TrayFromDraft />
    </TripDraftProvider>,
  );

const openPicks = (count: number) => {
  const countButton = screen.getByRole('button', {
    name: `${count} parks picked`,
  });
  fireEvent.click(countButton);
  return countButton;
};

describe('TripTray dock', () => {
  test('marks itself so the page clears the tray and chip', () => {
    const { container } = renderTray(['arches']);
    expect(container.querySelector('[data-trip-tray]')).toBeInTheDocument();
  });
});

describe('TripTray row', () => {
  test('shows the picked names in visit order beside one action that runs once', () => {
    renderTray(['zion', 'arches', 'bryce']);

    const tray = within(screen.getByRole('region', { name: 'Your trip' }));
    expect(tray.getByText('Zion, Arches, Bryce Canyon')).toBeInTheDocument();
    expect(tray.getAllByRole('button').map((b) => b.textContent)).toEqual([
      '3 parks picked',
      'Create trip',
    ]);

    fireEvent.click(tray.getByRole('button', { name: 'Create trip' }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe('TripTray picks list', () => {
  test('the count opens the picks in visit order, and removing one updates the draft', () => {
    renderTray(['zion', 'arches', 'bryce']);

    openPicks(3);

    const list = within(screen.getByRole('dialog', { name: 'Your picks' }));
    expect(
      list.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual(['1ZionRemove', '2ArchesRemove', '3Bryce CanyonRemove']);

    fireEvent.click(list.getByRole('button', { name: 'Remove Zion' }));

    expect(screen.getByTestId('draft')).toHaveTextContent('arches,bryce');
    expect(
      list.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual(['1ArchesRemove', '2Bryce CanyonRemove']);
    expect(
      screen.getByRole('button', { name: '2 parks picked' }),
    ).toBeInTheDocument();
    expect(list.getByRole('button', { name: 'Remove Arches' })).toHaveFocus();
  });

  test.each([
    ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
    [
      'a tap outside',
      () =>
        fireEvent.click(document.body.querySelector('[aria-hidden="true"]')!),
    ],
  ])('%s closes the list and focus returns to the count', (_, close) => {
    renderTray(['zion', 'arches']);
    const countButton = openPicks(2);

    close();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(countButton).toHaveFocus();
  });

  test('removing the last pick, named by its id before its details load, closes the list with the tray', () => {
    renderTray(['yosemite']);
    fireEvent.click(screen.getByRole('button', { name: '1 park picked' }));

    fireEvent.click(screen.getByRole('button', { name: 'Remove yosemite' }));

    expect(screen.getByTestId('draft')).toBeEmptyDOMElement();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Your trip' }),
    ).not.toBeInTheDocument();
  });
});
