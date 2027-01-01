import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {CelebrationJourney} from '../pages/CelebrationExperience';
import '../index.css';
import { MotionConfig } from 'framer-motion';

const keepsake=window.CELEBRATION;
createRoot(document.getElementById('root')).render(
  <MemoryRouter><MotionConfig reducedMotion="user"><CelebrationJourney eventId={keepsake.id} offline={keepsake}/></MotionConfig></MemoryRouter>
);
