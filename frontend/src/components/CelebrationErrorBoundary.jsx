import {Component} from 'react';

/** Keep a renderer failure from becoming a featureless black screen. */
export default class CelebrationErrorBoundary extends Component {
  state={failed:false};

  static getDerivedStateFromError(){return {failed:true};}

  componentDidCatch(error,info){
    // Keep diagnostics useful without logging the event payload or protected media.
    console.error('Celebration renderer failed', {name:error?.name||'Error',componentStack:info?.componentStack||''});
  }

  render(){
    if(!this.state.failed)return this.props.children;
    return <main role="alert" className="min-h-screen grid place-content-center gap-4 px-6 text-center bg-[#0b1020] text-white">
      <h1 className="text-2xl font-semibold">We couldn’t open this celebration.</h1>
      <p className="max-w-md text-white/75">The celebration encountered a display problem. Your access remains protected. You can safely try loading it again.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" className="btn-gold rounded-lg px-5 py-3" onClick={()=>window.location.reload()}>Try again</button>
        <a className="rounded-lg border border-white/25 px-5 py-3" href="/">Go to home</a>
      </div>
    </main>;
  }
}
