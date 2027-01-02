import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import * as T from 'three';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {PerspectiveCamera} from '@react-three/drei/core/PerspectiveCamera';
import {gsap} from 'gsap';
import {loadPastry,preloadPastry,modelUrl,sculpture} from './sculpture';

let available=false;
function checkWebGL(){
  if(available)return true;
  try {
    const context=document.createElement('canvas').getContext('webgl2');
    if(!context)return false;
    context.getExtension('WEBGL_lose_context')?.loseContext();
    available=true;
    return true;
  } catch {return false;}
}
export function preloadCakeModel(){
  return checkWebGL()?preloadPastry():Promise.resolve();
}

function Candle({index,count,height,lit,phase,onTap,color,flameColor,still,smoke,glow}) {
  const fire=useRef(),wisp=useRef(),light=useRef(),age=useRef(0);
  const angle=index*2.39996,radius=count===1?0:.34*Math.sqrt((index+.5)/count);
  useFrame(({clock},dt)=>{
    const t=clock.elapsedTime,visible=lit;
    const size=fire.current.scale;
    const target=visible?(still?1:1+.08*Math.sin(t*10+index)+.04*Math.sin(t*17-index)):0;
    const s=T.MathUtils.damp(size.y,target,12,dt);size.set(s,s,s);
    if(light.current)light.current.intensity=s*.48;
    age.current=smoke?age.current+dt:0;
    if(wisp.current && smoke){
      const p=Math.min(1,age.current/1.25);
      wisp.current.position.set(still?0:Math.sin(p*7+index)*p*.07,.40+(still?0:p*.42),0);
      wisp.current.scale.set(.008+p*.036,.055+p*.10,.012);
      wisp.current.material.opacity=(1-p)*.46;
    }
  });
  return <group position={[Math.sin(angle)*radius,height,Math.cos(angle)*radius]} onClick={e=>{e.stopPropagation();onTap(index)}}>
    <mesh position-y={.16}><cylinderGeometry args={[.025,.027,.32,14]}/><meshStandardMaterial color={color}/></mesh>
    {Array.from({length:5},(_,i)=><mesh key={i} position-y={.048+i*.053} rotation={[Math.PI/2,.14,0]}><torusGeometry args={[.026,.0035,5,14]}/><meshStandardMaterial color="#f9ddac"/></mesh>)}
    <mesh position-y={.334}><cylinderGeometry args={[.004,.004,.035,6]}/><meshBasicMaterial color="#453124"/></mesh>
    <group ref={fire} position-y={.35} scale={1}>
      <sprite scale={[.19,.22,1]} position-y={.045}><spriteMaterial map={glow} color={flameColor} transparent depthWrite={false} opacity={.48}/></sprite>
      <mesh position-y={.035} scale={[.025,.062,.025]}><sphereGeometry args={[1,12,12]}/><meshBasicMaterial color={flameColor}/></mesh>
      <mesh position={[0,.019,.012]} scale={[.015,.031,.017]}><sphereGeometry args={[1,10,10]}/><meshBasicMaterial color="#fff3bb"/></mesh>
      {index<3 && <pointLight ref={light} color="#ffae56" distance={1.15} decay={1}/>}
    </group>
    <mesh visible={smoke} ref={wisp} scale={[.012,.078,.011]}><sphereGeometry args={[1,8,8]}/><meshBasicMaterial color="#cabeb0" transparent depthWrite={false} opacity={0}/></mesh>
    <mesh position-y={.23}><cylinderGeometry args={[.06,.06,.5,8]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh>
  </group>;
}
function AdaptiveResolution({onSlow}){
  const {setDpr}=useThree(), sampled=useRef({frames:0,elapsed:0,warmup:0,level:0});
  useFrame((_,delta)=>{
    const s=sampled.current;if(document.hidden)return;
    s.warmup+=delta;if(s.warmup<1.4)return;
    s.frames++;s.elapsed+=Math.min(delta,.5);
    if(s.elapsed<.9)return;
    const fps=s.frames/s.elapsed;
    if(fps<28 && s.level<2){s.level++;setDpr(s.level===1?.82:.65);onSlow();}
    s.frames=s.elapsed=0;
  });
  return null;
}
function SetPiece({shapes,cake,colors,phase,lost,onTap,still,weak,onReady}){
  const camera=useRef(),knife=useRef(),sweep=useRef(),keyLight=useRef();
  const {size}=useThree(), portrait=size.width/size.height<1.15;
  // Material colors are updated in place below; rebuilding the sculpture here would restart the cake scene.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const model=useMemo(()=>sculpture(shapes,cake,colors),[shapes,cake.design,cake.decoration,cake.stand]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(()=>{model.updateColors(cake,colors);},[model,cake.color,cake.standColor,colors.frosting,colors.cakeDecoration]);
  const glow=useMemo(()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=32;const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(16,16,0,16,16,16);gradient.addColorStop(0,'#fff');gradient.addColorStop(.24,'#ffffff80');gradient.addColorStop(1,'#fff0');ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);return new T.CanvasTexture(canvas);},[]);
  useEffect(()=>()=>glow.dispose(),[glow]);
  // Own the Fiber render pass so readiness follows a draw with the final camera.
  const rendered=useRef(false);
  useFrame(({gl,scene,camera:current})=>{
    if(current!==camera.current || !size.width || !size.height)return;
    gl.render(scene,current);
    if(!rendered.current && gl.info.render.calls && !gl.getContext().isContextLost()){
      rendered.current=true;
      onReady();
    }
  },1);
  useEffect(()=>()=>model.dispose(),[model]);
  useLayoutEffect(()=>{
    const cam=camera.current,blade=knife.current,group=sweep.current,light=keyLight.current;
    const tl=gsap.timeline({defaults:{duration:still?0:.42,ease:'power2.inOut'}});
    const serving=phase==='final'||phase==='cut';
    const aim=()=>cam.lookAt(serving?.55:.03,serving?.02:.20,serving?.49:.16);
    const aspect=size.width/Math.max(1,size.height);
    const distance=portrait?Math.max(3.65,4.12/aspect):4.35;
    group.position.y=group.rotation.y=0;
    if(phase==='arrival'||phase==='wish'){
      model.slice.position.set(0,0,0);model.plate.visible=false;blade.visible=false;
      cam.position.set(.38,1.76,distance);
    }
    else if(phase==='ready'){blade.visible=true;blade.position.set(.6,1.25,.64);blade.rotation.set(0,-.45,-.16);tl.to(light,{intensity:3.5},0);}
    else if(phase==='cut'){
      blade.visible=true;model.plate.visible=true;
      const d=still?.03:cake.cut==='slow'?.82:.45;
      tl.to(blade.position,{y:.12,duration:d},0).to(blade.rotation,{z:-.34,duration:d},0)
        .to(blade.position,{y:1.4,x:1.9,duration:d*.8},d)
        .to(model.slice.position,{x:.87,y:.10,z:.32,duration:d},d*.8)
        .to(model.slice.position,{x:1.08,y:-.25,z:.58,duration:d},d*1.65);
    }else if(phase==='final'){blade.visible=false;model.plate.visible=true;model.slice.position.set(1.08,-.25,.58);
      tl.to(cam.position,{x:1.15,y:2.42,z:distance+(portrait?1.15:1.22),onUpdate:aim},0);}
    aim();return ()=>tl.kill();
  },[phase,model,cake.cut,still,portrait,size.width,size.height]);
  const dots=useMemo(()=>Float32Array.from({length:24},(_,i)=>i%3===0?Math.sin(i*83)*3:i%3===1?.35+Math.abs(Math.sin(i*7))*2:-1.8+Math.cos(i*11)*1.2),[]);
  return <>
    <PerspectiveCamera ref={camera} makeDefault fov={portrait?42:35} near={.1} far={25} position={[.45,1.9,3.9]}/>
    <hemisphereLight args={[colors.ambientLighting,'#96756b',1.35]}/>
    <directionalLight ref={keyLight} position={[-2.5,4,3]} color={colors.lighting} intensity={3.1} castShadow={!weak} shadow-mapSize={[768,768]} shadow-bias={-.001} shadow-normalBias={.012} shadow-camera-left={-2} shadow-camera-right={2} shadow-camera-top={2} shadow-camera-bottom={-2} shadow-radius={3}/>
    <directionalLight position={[2,2,-2]} color={colors.ambientLighting} intensity={2.5}/>
    <group ref={sweep}><primitive object={model.root}/>
    {Array.from({length:cake.candles},(_,i)=><Candle key={i} index={i} count={cake.candles} height={model.top} glow={glow} phase={phase} lit={!lost.includes(i)} smoke={lost.includes(i)&&(phase==='breath'||phase==='wish')} onTap={onTap} color={colors.candle} flameColor={colors.glow} still={still}/>)}</group>
    <group ref={knife} visible={false}>
      <mesh position={[-.18,0,0]} rotation-z={-.065} scale={[.57,.088,.014]}><sphereGeometry args={[1,26,10]}/><meshStandardMaterial color="#c7ccd1" metalness={.5} roughness={.21}/></mesh>
      <mesh position-x={.52} scale={[.22,.053,.041]}><sphereGeometry args={[1,18,10]}/><meshStandardMaterial color="#543628"/></mesh>
      <mesh position-x={.32}><boxGeometry args={[.045,.105,.073]}/><meshStandardMaterial color="#c9a164"/></mesh>
    </group>
    <mesh rotation-x={-Math.PI/2} position-y={-.428} receiveShadow><planeGeometry args={[20,20]}/><shadowMaterial transparent opacity={.105}/></mesh>
    <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[dots,3]}/></bufferGeometry><pointsMaterial color={colors.particle} size={.012} transparent opacity={.52}/></points>
  </>;
}
export default function CakeStage({onFail,active=true,...props}){
  const [shapes,setShapes]=useState(null),[visible,setVisible]=useState(active&&!document.hidden);
  const [weak,setWeak]=useState(()=>(navigator.hardwareConcurrency||4)<=4);
  useEffect(()=>{let alive=true,geometries;loadPastry(modelUrl).then(g=>{geometries=g;if(alive)setShapes(g);else Object.values(g).forEach(v=>v.dispose())}).catch(onFail);
    return ()=>{alive=false;if(geometries)Object.values(geometries).forEach(v=>v.dispose())};
  },[onFail]);
  useEffect(()=>{const update=()=>setVisible(active&&!document.hidden);update();document.addEventListener('visibilitychange',update);return()=>document.removeEventListener('visibilitychange',update)},[active]);

  // Fiber configures the renderer asynchronously, outside React's error boundary.
  const [supported]=useState(checkWebGL);
  useEffect(()=>{if(!supported)onFail();},[supported,onFail]);
  if(!supported)return null;
  return <Canvas shadows={!weak} dpr={[1,weak?1:1.35]} frameloop={visible?'always':'never'} gl={{alpha:true,antialias:!weak,powerPreference:'low-power'}}
    onCreated={({gl})=>{gl.domElement.addEventListener('webglcontextlost',onFail,{once:true})}}>
    <AdaptiveResolution onSlow={()=>setWeak(true)}/>{shapes && <SetPiece shapes={shapes} weak={weak} {...props}/>}</Canvas>;
}

