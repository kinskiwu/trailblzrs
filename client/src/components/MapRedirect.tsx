import { Navigate, useLocation } from 'react-router';
import { mergeSearchParams } from '../lib/mergeSearchParams';

const MapRedirect = () => {
  const { search } = useLocation();
  const params = mergeSearchParams(new URLSearchParams(search), {
    view: 'map',
  });

  return (
    <Navigate
      replace
      to={{ pathname: '/', search: params.toString() }}
    />
  );
};

export default MapRedirect;
