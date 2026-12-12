import TabBar from './components/TabBar';
import Parks from './pages/Parks';
import Plan from './pages/Plan';
import Trips from './pages/Trips';
import NotFound from './pages/NotFound';
import { useScrollToTopOnNewPage } from './lib/useScrollToTopOnNewPage';
import { Routes, Route } from 'react-router';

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
            path='/trips/:tripId?'
            element={<Trips />}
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
