import './App.css';
import type { ReactNode } from 'react';
import TabBar from './components/TabBar';
import Parks from './pages/Parks';
import Plan from './pages/Plan';
import Trips from './pages/Trips';
import NotFound from './pages/NotFound';
import { Routes, Route } from 'react-router';

// Plan, Trips and NotFound keep their old layout until their rebuild PRs.
const Legacy = ({ children }: { children: ReactNode }) => (
  <div
    className='app main-content'
    style={{ paddingBottom: 120 }}
  >
    {children}
  </div>
);

function App() {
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
            element={
              <Legacy>
                <Plan />
              </Legacy>
            }
          />
          <Route
            path='/trips/:tripId?'
            element={
              <Legacy>
                <Trips />
              </Legacy>
            }
          />
          <Route
            path='*'
            element={
              <Legacy>
                <NotFound />
              </Legacy>
            }
          />
        </Routes>
      </main>
      <TabBar />
    </>
  );
}

export default App;
