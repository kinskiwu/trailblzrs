import type { ParkDetails } from '../types';

interface ParkSummaryProps {
  park: ParkDetails;
  index: number;
}

const ParkSummary = ({ park, index }: ParkSummaryProps) => {
  return (
    <div className='park-summary'>
      #{index + 1} <strong>{park.parkName}</strong>{' '}
      <span className='summary-separator'>|</span>
      {park.state} <span className='summary-separator'>|</span>
      <a href={park.npsLink}>NPS Website</a>{' '}
      <span className='summary-separator'>|</span>
      <a href={park.directions}>Directions</a>
    </div>
  );
};

export default ParkSummary;
