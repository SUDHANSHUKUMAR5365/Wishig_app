import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {FileArchive} from 'lucide-react';
import {readKeepsake} from '../lib/readKeepsake';
import {CelebrationJourney} from './CelebrationExperience';

export default function SavedCelebration(){
  const [copy,setCopy]=useState(null), [error,fail]=useState(''), [busy,wait]=useState(false);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  useEffect(()=>()=>copy?.dispose(),[copy]);
  async function select(e){
    const file=e.target.files[0];
    if(!file)return;
    e.target.value='';
    wait(true);fail('');
    try{
      if(file.size>160*1024*1024)throw Error('For ZIPs over 160 MB, extract and open index.html on a computer.');
      const bytes=new Uint8Array(await file.arrayBuffer());
      if(mounted.current)setCopy(readKeepsake(bytes));
    }catch(err){fail(err.message);}
    finally{if(mounted.current)wait(false);}
  }
  if(copy)return <CelebrationJourney offline={copy.event} eventId="keepsake"/>;
  return <main className="max-w-md mx-auto text-white text-center min-h-screen flex flex-col justify-center items-center gap-6 px-6">
    <FileArchive size={44} className="text-amber-200"/>
    <h1 className="font-heading text-4xl">Open a saved celebration</h1>
    <p>Select your Celebration QR ZIP. It stays on this device. No upload or extraction is needed.</p>
    <label className="btn-gold rounded-full px-6 py-3 cursor-pointer focus-within:ring-2">
      {busy?'Opening…':'Choose ZIP'}
      <input type="file" className="sr-only" accept=".zip,application/zip" disabled={busy} onChange={select}/>
    </label>
    {error&&<p role="alert">{error}</p>}
    <Link className="py-3 underline" to="/settings">Back to Settings</Link>
  </main>;
}
