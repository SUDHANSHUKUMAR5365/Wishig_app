import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader';
import modelUrl from './patisserie.glb.gz';

async function parsePastry(url) {
  const response=await fetch(url, {signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(30000) : undefined});
  if(!response.ok)throw Error('Cake asset unavailable');
  const bytes=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const {scene}=await new GLTFLoader().parseAsync(bytes,'');
  const meshes={};
  scene.traverse(node=>{if(node.isMesh){
    const g=node.geometry;g.computeVertexNormals();
    const p=g.attributes.position,uv=[];
    for(let i=0;i<p.count;i++)uv.push((p.getX(i)+p.getZ(i))*.85,p.getY(i)*1.8);
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); meshes[node.name]=g;
    node.material.dispose();
  }});
  return meshes;
}
let pastryPromise;
export function preloadPastry() {
  if(!pastryPromise)pastryPromise=parsePastry(modelUrl).catch(error=>{pastryPromise=null;throw error;});
  return pastryPromise;
}
export async function loadPastry(url) {
  const source=url===modelUrl?await preloadPastry():await parsePastry(url);
  return Object.fromEntries(Object.entries(source).map(([name,geometry])=>[name,geometry.clone()]));
}
export {modelUrl};
const gold='#d7ab59';
const recipes={
  botanical:['flowers','#efd5ac',1],rose:['flowers','#b64c66',1],berry:['berries','#be403d',1],
  ribbon:['ribbon','#b55268',2],gilded:['flowers',gold,2],celestial:['stars','#849ee3',2],
  chocolate:['chocolate','#482922',1],gala:['chocolate',gold,2],noir:['berries','#713333',1],
};
function grain() {
  const data=new Uint8Array(128*128);let seed=731;
  for(let i=0;i<data.length;i++){seed=(seed*16807)%2147483647;data[i]=80+seed%125;}
  const tex=new T.DataTexture(data,128,128,T.RedFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;return tex;
}
export function sculpture(shapes,cake,c) {
  const root=new T.Group(), body=new T.Group(),slice=new T.Group();root.add(body,slice);
  const bodyGarnish=new T.Group(),sliceGarnish=new T.Group();
  body.add(bodyGarnish);slice.add(sliceGarnish);
  const geo={...shapes, ball:new T.SphereGeometry(1,14,10),bead:new T.SphereGeometry(1,8,5),ring:new T.TorusGeometry(1,.025,8,64),
    rod:new T.CylinderGeometry(1,1,1,32),slab:new T.BoxGeometry(1,1,1)};
  const top=recipes[cake.design] || recipes.berry,decor=cake.decoration==='signature'?top[0]:cake.decoration;
  const grainMap=grain(), crumbCanvas=document.createElement('canvas');
  crumbCanvas.width=crumbCanvas.height=128;
  const pen=crumbCanvas.getContext('2d');pen.fillStyle='#fff0da';pen.fillRect(0,0,128,128);
  let seed=27;const rand=()=>((seed=(seed*16807)%2147483647)/2147483647);
  for(let i=0;i<2000;i++){pen.fillStyle=i%3?'#bd947845':'#fff9e5';pen.beginPath();pen.ellipse(rand()*128,rand()*128,rand()*1.5+.3,rand()*.8+.2,rand()*3,0,Math.PI*2);pen.fill();}
  const crumb=new T.CanvasTexture(crumbCanvas);crumb.colorSpace=T.SRGBColorSpace;crumb.wrapS=crumb.wrapT=T.RepeatWrapping;
  const mats=new Map(),batches=new Map(),matrix=new T.Object3D(),dynamic={frosting:[],cakeBase:[],decoration:[],stand:[]};
  function mat(color,kind,role=null){
    const key=color+kind+(role||'');if(!mats.has(key)){
      const metal=kind==='metal';
      mats.set(key,new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:metal?.26:kind==='glaze'?.29:.68,
        metalness:metal?.54:.02,...(kind==='crumb'?{map:crumb}:{}),...(kind==='crumb'||kind==='cream'?{bumpMap:grainMap,bumpScale:kind==='crumb'?.035:.007}:{})}));
    }
    const material=mats.get(key);if(role&&!dynamic[role].includes(material))dynamic[role].push(material);return material;
  }
  function stamp(group,shape,col,kind,pos,scale=[1,1,1],rot=[0,0,0],role=null){
    const key=[group.uuid,shape,col,kind,role||''].join(':');if(!batches.has(key))batches.set(key,{group,shape,material:mat(col,kind,role),list:[]});
    matrix.position.set(...pos);matrix.scale.set(...scale);matrix.rotation.set(...rot);matrix.updateMatrix();batches.get(key).list.push(matrix.matrix.clone());
  }
  function tier(y,r){
    for(const [name,g] of Object.entries(shapes)){
      if(!/^(Body|Slice)/.test(name))continue;
      const group=name.startsWith('Slice')?slice:body,layer=Number(name.match(/(?:Layer|Face)(\d)/)?.[1]);
      const coat=name.endsWith('Coat'),cream=!Number.isFinite(layer)||layer%2===1;
      const tone=coat?c.frosting:cream?'#fff2cf':layer===2?'#c57b52':'#d5a066';
      const role=coat?'frosting':null,m=new T.Mesh(g,mat(tone,cream?'cream':'crumb',role));m.position.y=y;m.scale.setScalar(r);m.castShadow=true;group.add(m);
    }
    for(let i=0;i<36;i++){
      const a=i*Math.PI/18+.038,group=a>.05&&a<.91?sliceGarnish:bodyGarnish;
      const point=(rad,h,dx=0,dz=0)=>[r*(rad*Math.sin(a)+dx),y+r*h,r*(rad*Math.cos(a)+dz)];
      const sc=(x,h,z)=>[r*x,r*h,r*z];
      stamp(group,'Rosette',c.frosting,'cream',point(.88,.61),sc(1.1,.83,1.1),[0,a,0],'frosting');
      stamp(group,'ball',cake.color,'glaze',point(1.006,.11),sc(.092,.034,.037),[0,a,.16*Math.cos(3*a)],'cakeBase');
      // Royal icing garlands follow the curved wall and stay on their own wedge.
      for(let j=0;j<6;j++){
        const t=a+(j/6-.5)*Math.PI/18,local=t<0?t+2*Math.PI:t;
        const target=local>.05&&local<.91?slice:body;
        const wave=.36+.073*Math.cos(8*t);
        stamp(target,'bead',c.frosting,'cream',[r*1.013*Math.sin(t),y+r*wave,r*1.013*Math.cos(t)],sc(.023,.014,.012),[0,t,0],'frosting');
      }
      if(i%3===0){
        const leaf=a+.10;
        stamp(group,'ball',decor==='flowers'?'#778560':top[1],'cream',point(.82,.70,.07*Math.sin(leaf),.07*Math.cos(leaf)),sc(.084,.017,.034),[.22,-a,.26]);
      }
      if(i%2===0){
        const shade=i%4===0?'#e9c083':c.cakeDecoration;
        stamp(group,'rod',shade,'glaze',point(.73,.628),sc(.006,.038,.006),[1.48,a,.4],i%4===0?null:'decoration');
      }
      if(i%3!==0)continue;
      if(decor==='berries'){
        if(cake.design==='noir'){
          stamp(group,'ball','#85243a','glaze',point(.85,.775),sc(.075,.078,.075));
          stamp(group,'rod','#776346','cream',point(.85,.875,.013),sc(.006,.11,.006),[.17,0,-.28]);
          continue;
        }
        stamp(group,'Strawberry',i%2?'#a51d32':'#cf3441','glaze',point(.85,.697),sc(1.04,1,1.04));
        for(let j=0;j<13;j++){let t=j*2.4,h=.04+.011*j,rr=.071*Math.sin(Math.PI*(h/.23))**.7;
          stamp(group,'ball','#e6b082','cream',point(.85,.697+h,rr*Math.cos(t),rr*Math.sin(t)),sc(.006,.009,.006));}
        for(let j=0;j<5;j++)stamp(group,'ball','#54764a','cream',point(.85,.705,.05*Math.cos(j*1.26),.05*Math.sin(j*1.26)),sc(.045,.009,.025),[0,-j*1.26,0]);
      }else if(decor==='flowers'){
        for(let j=0;j<7;j++){const t=j*.898;stamp(group,'ball',i%2?top[1]:'#e8a2a6','cream',point(.86,.727,.06*Math.cos(t),.06*Math.sin(t)),sc(.064,.021,.040),[0,-t,.46]);}
        for(let j=0;j<5;j++){const t=j*1.257+.38;stamp(group,'ball',i%2?'#e3a28c':'#d5838b','cream',point(.86,.753,.033*Math.cos(t),.033*Math.sin(t)),sc(.041,.018,.027),[0,-t,.6]);}
        stamp(group,'ball',gold,'metal',point(.86,.77),sc(.034,.028,.034));
      }else if(decor==='chocolate'){
        stamp(group,'slab',top[1],'glaze',point(.85,.77),sc(.11,.24,.031),[.2,a,.36]);
        for(let j=0;j<3;j++)stamp(group,'ball',gold,'metal',point(.86,.73+j*.046),sc(.033,.009,.028));
      }else if(decor==='stars'){
        for(let j=0;j<5;j++)stamp(group,'ball',gold,'metal',point(.86,.75,.033*Math.cos(j*1.257),.033*Math.sin(j*1.257)),sc(.065,.017,.023),[0,-j*1.257,0]);
      }else{
        for(const k of [-1,1])stamp(group,'ball',cake.color,'glaze',point(.87,.726,k*.06),sc(.082,.021,.043),[0,.15,k*.35]);
        stamp(group,'ball',gold,'metal',point(.87,.742),sc(.033,.034,.034));
      }
    }
  }
  tier(0,1);if(top[2]===2)tier(.615,.57);
  const stand=cake.standColor||(cake.stand==='brass'?gold:cake.stand==='glass'?'#a6cfcd':'#f7e9d2');
  const pedestal=new T.LatheGeometry([[0,-.42],[.43,-.42],[.46,-.40],[.43,-.373],[.23,-.355],[.15,-.30],[.14,-.19],[.19,-.15],[.83,-.11],[1.13,-.078],[1.17,-.045],[1.17,-.02],[1.13,-.006],[0,-.006]].map(([x,y])=>new T.Vector2(x,y)),72);
  geo.pedestal=pedestal;stamp(root,'pedestal',stand,cake.stand==='brass'?'metal':'glaze',[0,0,0],[1,1,1],[0,0,0],'stand');
  stamp(root,'ring',gold,'metal',[0,-.033,0],[1.162,1.162,.45],[Math.PI/2,0,0]);
  const plate=new T.Group();root.add(plate);plate.position.set(1.38,-.31,1.06);
  stamp(plate,'ball',stand,'glaze',[0,0,0],[.64,.056,.59],[0,0,0],'stand');stamp(plate,'ring',gold,'metal',[0,.022,0],[.60,.55,.28],[Math.PI/2,0,0]);
  for(const {group,shape,material,list} of batches.values()){const m=new T.InstancedMesh(geo[shape],material,list.length);list.forEach((v,i)=>m.setMatrixAt(i,v));m.castShadow=true;m.receiveShadow=true;group.add(m);}
  const updateColors=(nextCake,nextColors)=>{
    const updates={frosting:nextColors.frosting,cakeBase:nextCake.color,decoration:nextColors.cakeDecoration,stand:nextCake.standColor||(nextCake.stand==='brass'?gold:nextCake.stand==='glass'?'#a6cfcd':'#f7e9d2')};
    Object.entries(updates).forEach(([role,color])=>dynamic[role].forEach(material=>material.color.set(color)));
  };
  const dispose=()=>{root.traverse(o=>{if(o.isInstancedMesh)o.dispose()});Object.entries(geo).forEach(([k,g])=>{if(!shapes[k])g.dispose()});mats.forEach(m=>m.dispose());grainMap.dispose();crumb.dispose()};
  return {root,slice,plate,garnishes:[bodyGarnish,sliceGarnish],top:top[2]===2?.97:.62,updateColors,dispose};
}
