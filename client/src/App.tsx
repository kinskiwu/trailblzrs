import TabBar from './components/TabBar';
import Parks from './pages/Parks';
import Plan from './pages/Plan';
import Itinerary from './pages/Itinerary';
import TripList from './pages/TripList';
import NotFound from './pages/NotFound';
import { useScrollToTopOnNewPage } from './lib/useScrollToTopOnNewPage';
import { Routes, Route, useParams } from 'react-router';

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
            element={<Parks />}
          />
          <Route
            path='/parks'
            element={<Parks />}
          />
          <Route
            path='/map'
            element={<Parks view='map' />}
          />
          <Route
            path='/plan'
            element={<Plan />}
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
