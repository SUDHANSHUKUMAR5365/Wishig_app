import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ChevronLeft, ChevronRight, Settings } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

const row = 'flex items-center justify-between w-full px-4 py-4 text-left';
const section = 'glass rounded-xl divide-y divide-white/10 mb-5';

export default function SettingsPage() {
  const { token, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [action, setAction] = useState('');
  const [phrase, setPhrase] = useState('');
  const [busy, setBusy] = useState(false);
  const close = () => { setAction(''); setPhrase(''); };
  const signOut = () => { logout(); navigate('/login', { replace: true }); };
  const remove = async () => {
    if (phrase !== 'Delete Account' || busy) return;
    setBusy(true);
    try {
      await axios.delete(process.env.REACT_APP_BACKEND_URL + '/api/account', {
        headers: { Authorization: 'Bearer ' + token }, data: { confirmation: phrase }
      });
      toast.success('Account deleted');
      signOut();
    } catch { toast.error('Could not confirm deletion. Please try again.'); }
    finally { setBusy(false); }
  };

  return <main className="min-h-screen px-4 py-12 text-white max-w-xl mx-auto">
    <Link to={!token?'/':isAdmin ? '/admin' : '/dashboard'} className="inline-flex min-h-11 text-slate-400 items-center"><ChevronLeft size={18}/> Back</Link>
    <h1 className="my-6 font-heading text-3xl flex items-center gap-3"><Settings className="text-yellow-500"/>Settings</h1>
    <div className={section}>
      <Link className={row} to="/keepsake">Open saved ZIP<ChevronRight size={16}/></Link>
      {(token?[[isAdmin ? '/admin' : '/profile', isAdmin ? 'Manage celebrations' : 'Edit profile'], ...(!isAdmin ? [['/premium', 'Membership and payments']] : []), ['/how-to-create', 'How to Create'], ['/support', 'Help and support tickets']]:[['/how-to-create','How to Create'],['/login','Sign in']]).map(([url,label]) =>
        <Link className={row} key={url} to={url}>{label}<ChevronRight size={16}/></Link>)}
    </div>
    <section className="glass mb-5 overflow-hidden rounded-2xl border border-amber-200/15 bg-gradient-to-br from-amber-200/[0.08] via-white/[0.035] to-fuchsia-300/[0.06] p-5 shadow-xl shadow-black/10 sm:p-6">
      <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-amber-200/80">About Celebration QR</span>
      <h2 className="mt-2 font-heading text-2xl leading-tight text-white sm:text-3xl">Make a moment feel unforgettable.</h2>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">Celebration QR turns birthdays, anniversaries and milestones into personal interactive experiences. Choose a memory album, style the cake and words, add photographs and messages, then invite someone to open their surprise by link or QR code.</p>
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[["09", "memory styles"], ["3D", "cake ceremony"], ["QR", "easy sharing"], ["ZIP", "offline keepsake"]].map(([value,label]) => <div key={label} className="rounded-xl border border-white/[0.08] bg-black/15 px-3 py-3"><span className="block font-heading text-lg font-semibold text-amber-100">{value}</span><span className="mt-1 block text-[11px] text-slate-400">{label}</span></div>)}
      </div>
    </section>
    <div className={section}>
      {[
        ['Agreements', 'Share photos, videos and music you have permission to use. Share celebration links only with the people you intend to invite. Wishes and quiz answers submitted by guests are visible to the celebration creator and administrators.'],
        ['License', 'Celebration QR is licensed under the MIT License. Created by Sudhanshu Kumar. Third-party libraries retain their own licenses.']
      ].map(([label,body]) => <details key={label}><summary className="px-4 py-4 cursor-pointer">{label}</summary><p className="px-4 pb-4 text-sm text-slate-300">{body}</p></details>)}
    </div>
    {token && <><div className={section}><button className={row} onClick={() => setAction('logout')}>Log out</button>
      {!isAdmin && <button className={row + ' text-red-300'} onClick={() => setAction('warning')}>Delete account</button>}
    </div>
    <Dialog open={!!action} onOpenChange={open => { if (!open && !busy) close(); }}>
      <DialogContent className="bg-[#131B2F] text-white border-white/10">
        <DialogHeader><DialogTitle>{action === 'logout' ? 'Log out?' : action === 'warning' ? 'Permanently delete your account?' : 'Confirm account deletion'}</DialogTitle>
          <DialogDescription>{action === 'logout' ? 'You can sign in again to access your celebrations.' : action === 'warning' ? 'This removes your account, celebrations, guest responses, tickets and payment history from the app. Your shared links will stop working. This cannot be undone.' : 'Type Delete Account exactly to confirm.'}</DialogDescription>
        </DialogHeader>
        {action === 'confirm' && <input aria-label="Deletion confirmation" autoComplete="off" value={phrase} onChange={e => setPhrase(e.target.value)} className="rounded px-3 py-2 bg-slate-800"/>}
        <div className="flex justify-end gap-2"><Button variant="ghost" disabled={busy} onClick={close}>Cancel</Button>
          {action === 'logout' ? <Button onClick={signOut}>Log out</Button> : action === 'warning' ? <Button variant="destructive" onClick={() => setAction('confirm')}>Continue</Button> :
            <Button variant="destructive" disabled={busy || phrase !== 'Delete Account'} onClick={remove}>{busy ? 'Deleting…' : 'Delete Account'}</Button>}</div>
      </DialogContent>
    </Dialog></>}
  </main>;
}
