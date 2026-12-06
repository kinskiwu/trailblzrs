import './App.css';
import Header from './components/Header';
import Parks from './pages/Parks';
import Trips from './pages/Trips';
import NotFound from './pages/NotFound';
import { Routes, Route } from 'react-router';

function App() {
  return (
    <div className='app'>
      <Header />
      <main className='main-content'>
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
            path='/trips/:tripId?'
            element={<Trips />}
          />
          <Route
            path='*'
            element={<NotFound />}
          />
        </Routes>
      </main>
    </div>
  );
}

export default App;
