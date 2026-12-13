import { useRef } from 'react';
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import { memoryThemes } from '@/lib/memoryThemes';
import { art } from './materials';
import './scrapbook.css';

export function AlbumHeading({ id, name }) {
  const ref=useRef(null);
  const {scrollYProgress}=useScroll({target:ref,offset:['start end','end start']});
  const y=useTransform(scrollYProgress,[0,1],[10,-10]);
  const reduced=useReducedMotion();
  return <header className="album-heading" ref={ref}>
    <div><div className="album-kicker"><i/> {name}’s photo collection</div><h3>{memoryThemes[id].name}</h3></div>
    <motion.img style={{y:reduced?0:y}} src={art(id,'keepsake.webp')} alt="" className="heading-keepsake"/>
  </header>;
}
