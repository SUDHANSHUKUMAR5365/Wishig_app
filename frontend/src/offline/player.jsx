import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {CelebrationJourney} from '../pages/CelebrationExperience';
import '../index.css';

const keepsake=window.CELEBRATION;
createRoot(document.getElementById('root')).render(
  <MemoryRouter><CelebrationJourney eventId={keepsake.id} offline={keepsake}/></MemoryRouter>
);
