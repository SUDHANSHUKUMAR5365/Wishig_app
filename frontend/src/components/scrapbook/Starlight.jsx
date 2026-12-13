import { DotLottieReact, setWasmUrl } from '@lottiefiles/dotlottie-react';
import { art } from './materials';

setWasmUrl(art('universe','player.wasm'));
export default function Starlight() {
  return <DotLottieReact src={art('universe','starlight.lottie')} className="glint-animation" aria-hidden="true"
    autoplay loop renderConfig={{devicePixelRatio:1,freezeOnOffscreen:true}}/>;
}
