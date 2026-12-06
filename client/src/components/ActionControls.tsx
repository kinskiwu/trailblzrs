import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import type { ChangeEvent } from 'react';
import { useTripDraft } from '../contexts/TripDraftContext';
import { useParksFilters, type SortBy } from '../queries/parks';

const ActionControls = () => {
  const { visitDate, setVisitDate } = useTripDraft();
  const {
    state: selectedState,
    setState: setSelectedState,
    sortBy,
    setSortBy,
  } = useParksFilters();

  const today = new Date();
  const maxDate = new Date();
  maxDate.setDate(today.getDate() + 7); // Allows selecting up to 7 days ahead

  const states = [
    'AL',
    'AK',
    'AZ',
    'AR',
    'CA',
    'CO',
    'CT',
    'DE',
    'FL',
    'GA',
    'HI',
    'ID',
    'IL',
    'IN',
    'IA',
    'KS',
    'KY',
    'LA',
    'ME',
    'MD',
    'MA',
    'MI',
    'MN',
    'MS',
    'MO',
    'MT',
    'NE',
    'NV',
    'NH',
    'NJ',
    'NM',
    'NY',
    'NC',
    'ND',
    'OH',
    'OK',
    'OR',
    'PA',
    'RI',
    'SC',
    'SD',
    'TN',
    'TX',
    'UT',
    'VT',
    'VA',
    'WA',
    'WV',
    'WI',
    'WY',
  ];

  const handleStateChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const state = e.target.value || null;
    setSelectedState(state);
  };

  const handleSortChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setSortBy(e.target.value as SortBy);
  };

  return (
    <div className='control-container'>
      <div className='control-group'>
        <span>📍 By Location</span>
        <select
          value={selectedState || ''}
          onChange={handleStateChange}
        >
          <option value=''>All States</option>
          {states.map((state) => (
            <option
              key={state}
              value={state}
            >
              {state}
            </option>
          ))}
        </select>
      </div>

      <div className='control-group'>
        <span>Visit Date:</span>
        <DatePicker
          selected={visitDate ? new Date(visitDate) : null}
          onChange={(date) =>
            setVisitDate(date ? date.toISOString().split('T')[0] : null)
          }
          minDate={today}
          maxDate={maxDate}
          placeholderText='Select a visit date 📅'
          dateFormat='yyyy-MM-dd'
        />
      </div>

      <div className='control-group'>
        <span>Sort by:</span>
        <select
          value={sortBy}
          onChange={handleSortChange}
        >
          <option value='name'>Name</option>
          <option value='activities'>🛶 Most Activities</option>
        </select>
      </div>
    </div>
  );
};

export default ActionControls;
