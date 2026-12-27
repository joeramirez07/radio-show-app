import { Outlet, Routes, Route } from 'react-router-dom';
import NavBar from '../../components/NavBar/NavBar';

import HomePage from '../HomePage/HomePage';
import GuestDJ from '../GuestDJ/GuestDJ';
import Shows from '../Shows.jsx';
import Schedule from '../Schedule.jsx';
import AudioTest from '../AudioTest.jsx';
import ShowDetail from '../Shows/ShowDetail.jsx';
import AdminPage from '../AdminPage.jsx';

import './App.css';

function WithNavBar() {
  return (
    <main className="App">
      <NavBar />
      <section id="main-section">
        <Outlet />
      </section>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Pages for running the station. Listeners aren't linked to these. */}
      <Route element={<WithNavBar />}>
        <Route path="/shows" element={<Shows />} />
        <Route path="/shows/:slug" element={<ShowDetail />} />
        <Route path="/schedule" element={<Schedule />} />
        <Route path="/audio-test" element={<AudioTest />} />
        <Route path="/admin" element={<AdminPage />} />
      </Route>
      <Route path="/dj" element={<GuestDJ />} />
      {/* Everything else is the player */}
      <Route path="*" element={<HomePage />} />
    </Routes>
  );
}
