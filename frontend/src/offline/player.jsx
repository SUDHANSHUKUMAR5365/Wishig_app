import GlobalSettings from '../components/GlobalSettings';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {CelebrationJourney} from '../pages/CelebrationExperience';
import '../index.css';
import { MotionConfig } from 'framer-motion';

const keepsake=window.CELEBRATION;
createRoot(document.getElementById('root')).render(
  <MemoryRouter><MotionConfig reducedMotion="user"><GlobalSettings offline><CelebrationJourney eventId={keepsake.id} offline={keepsake}/></GlobalSettings></MotionConfig></MemoryRouter>
);
