import MapRedirect from './components/MapRedirect';
import TabBar from './components/TabBar';
import Explore from './pages/Explore';
import EditTrip from './pages/EditTrip';
import Saved from './pages/Saved';
import Itinerary from './pages/Itinerary';
import TripList from './pages/TripList';
import NotFound from './pages/NotFound';
import { useScrollToTopOnNewPage } from './lib/useScrollToTopOnNewPage';
import { Routes, Route, useParams } from 'react-router';

const EditTripRoute = () => {
  const { tripId = '' } = useParams();
  return (
    <EditTrip
      key={tripId}
      tripId={tripId}
    />
  );
};

const ItineraryRoute = () => {
  const { tripId = '' } = useParams();
  return (
    <Itinerary
      key={tripId}
      tripId={tripId}
    />
  );
};

function App() {
  useScrollToTopOnNewPage();

  return (
    <>
      <main>
        <Routes>
          <Route
            path='/'
            element={<Explore />}
          />
          <Route
            path='/parks'
            element={<Explore />}
          />
          <Route
            path='/map'
            element={<MapRedirect />}
          />
          <Route
            path='/saved'
            element={<Saved />}
          />
          <Route
            path='/trips'
            element={<TripList />}
          />
          <Route
            path='/trips/:tripId'
            element={<ItineraryRoute />}
          />
          <Route
            path='/trips/:tripId/edit'
            element={<EditTripRoute />}
          />
          <Route
            path='*'
            element={<NotFound />}
          />
        </Routes>
      </main>
      <TabBar />
    </>
  );
}

export default App;
