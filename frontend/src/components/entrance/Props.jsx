import {createContext, useContext} from 'react';
import {motion} from 'framer-motion';
import {art} from '../scrapbook/materials';

export const PropContext=createContext(null);

// The poses belong to the moving part. All images share their prop's registration points.
function Layer({name,peek={},open={},idle={},reject={},endingStart=open,origin='50% 50%',delay=0,repeat=4}) {
  const {theme,pose,reduced}=useContext(PropContext);
  const home={x:'0%',y:'0%',rotate:0,rotateY:0,rotateX:0,scale:1,scaleX:1,scaleY:1,opacity:1};
  const poses={closed:{...home,...idle}, peek:{...home,...peek}, reject:{...home,...peek,...reject},
    open:{...home,...open}, ready:{...home,...endingStart}, end:{...home}};
  const resting=pose==='closed' && Object.keys(idle).length>0;
  return <motion.img className={'prop-layer layer-'+name} alt="" draggable={false}
    src={art(theme,'entrance/'+name+'.webp')} style={{transformOrigin:origin}}
    initial={false} animate={reduced && resting ? home : poses[pose]}
    transition={reduced?{duration:0}:resting?{duration:repeat,repeat:Infinity,ease:'easeInOut'}:
      {duration:pose==='reject'?.42:pose==='peek'?.6:.94,delay:pose==='open'?delay:0,ease:[.25,.72,.25,1]}}/>;
}
function Insert({kind,children}) {
  return <div className={'prop-insert insert-'+kind}>{children}</div>;
}
export function Diary({children}) {
  return <><Insert kind="flyleaf">{children}</Insert><Layer name="spine"/>
    <Layer name="cover" origin="27% 50%" idle={{rotateY:[0,-3,0]}} peek={{rotateY:-78}} reject={{rotateY:[-78,-66,-82,-78]}} open={{rotateY:-153}}/></>;
}
export function Cinema({children}) {
  return <><Insert kind="ticket">{children}</Insert>
    <Layer name="left" origin="8% 0%" idle={{scaleX:[1,.987,1]}} peek={{scaleX:.35,x:'-3%'}} reject={{x:['-3%','-1%','-4%','-3%']}} open={{scaleX:.12,x:'-13%'}}/>
    <Layer name="right" origin="92% 0%" idle={{scaleX:[1,.987,1]}} peek={{scaleX:.35,x:'3%'}} reject={{x:['3%','1%','4%','3%']}} open={{scaleX:.12,x:'13%'}}/></>;
}
export function Film({children}) {
  return <><Layer name="body"/><Layer name="spool" origin="30% 25%" idle={{rotate:[0,8,0]}} peek={{rotate:65}} reject={{rotate:[65,50,70,65]}} open={{rotate:480}}/>
    <Layer name="takeup" origin="28% 67%" peek={{rotate:40}} open={{rotate:330}}/><Insert kind="leader">{children}</Insert></>;
}
export function Letter({children}) {
  return <><Layer name="body"/><Insert kind="letter">{children}</Insert>
    <Layer name="flap" origin="50% 14%" idle={{rotateX:[0,3,0]}} peek={{rotateX:107}} reject={{rotateX:[107,91,114,107]}} open={{rotateX:171,y:'-3%'}}/></>;
}
export function Camera({children}) {
  return <><Layer name="body"/><Layer name="lens" origin="51% 42%" idle={{scale:[1,1.035,1]}} peek={{rotate:24,scale:1.04}} reject={{rotate:[24,7,35,24]}} open={{rotate:125,scale:[1.04,.8,1.03]}}/>
    <Insert kind="instant">{children}</Insert></>;
}
export function Gift({children}) {
  return <><Layer name="body"/><Insert kind="tag">{children}</Insert>
    <Layer name="lid" peek={{y:'-25%',rotate:-5}} open={{y:'-70%',x:'15%',rotate:24}} delay={.16}/>
    <Layer name="ribbon-left" origin="48% 25%" idle={{rotate:[0,-1.4,0]}} peek={{x:'-19%',y:'-23%',rotate:-20,scaleX:.7}}
      open={{x:'-53%',y:'-49%',rotate:-56,scaleX:.27,scaleY:1.16}}/>
    <Layer name="ribbon-right" origin="52% 25%" idle={{rotate:[0,1.4,0]}} peek={{x:'20%',y:'-26%',rotate:22,scaleX:.73}}
      reject={{rotate:[22,32,18,22]}} open={{x:'55%',y:'-53%',rotate:59,scaleX:.25,scaleY:1.16}}/>
    <Layer name="knot" peek={{y:'-31%',scaleX:.55}} open={{y:'-59%',scale:.24,opacity:0}}/></>;
}
export function Movie({children}) {
  return <><Layer name="body"/><Insert kind="slip">{children}</Insert>
    <Layer name="slate" origin="12% 31%" idle={{rotate:[0,-2,0]}} peek={{rotate:-21}} reject={{rotate:[-21,-4,-24,-21]}}
      endingStart={{rotate:-29}} open={{rotate:[-21,-38,0,-5,0]}}/></>;
}
export function Universe({children}) {
  return <><Layer name="body"/><Layer name="dial" origin="50% 54%" idle={{rotate:[-3,3,-3]}} repeat={6}
    peek={{rotate:55}} reject={{rotate:[55,32,65,55]}} open={{rotate:355,scale:.72}}/><Insert kind="chart">{children}</Insert></>;
}
export function Museum({children}) {
  return <><Insert kind="plaque">{children}</Insert><Layer name="portal"/>
    <Layer name="west" origin="25% 52%" idle={{rotateY:[0,-2,0]}} peek={{rotateY:-79}} reject={{rotateY:[-79,-68,-83,-79]}} open={{rotateY:-105}}/>
    <Layer name="east" origin="77% 52%" peek={{rotateY:79}} reject={{rotateY:[79,68,83,79]}} open={{rotateY:105}}/></>;
}

export const entrances={
  diary:{Object:Diary,title:'The keepsake diary',action:'Lift the cover',label:'Inside cover',ending:'Close the diary',closed:'Until the next chapter',exit:'turn'},
  cinematic:{Object:Cinema,title:'Behind the velvet',action:'Part the curtains',label:'Admission ticket',ending:'Draw the curtains',closed:'Curtain call',exit:'stage'},
  film:{Object:Film,title:'The memory reel',action:'Thread the projector',label:'Film leader',ending:'Rewind the reel',closed:'End of the reel',exit:'beam'},
  letters:{Object:Letter,title:'A sealed letter',action:'Break the wax seal',label:'Private correspondence',ending:'Fold the letter',closed:'Sealed with love',exit:'unfold'},
  polaroid:{Object:Camera,title:'The instant camera',action:'Press the shutter',label:'Print number',ending:'Put the print away',closed:'A moment to keep',exit:'develop'},
  gift:{Object:Gift,title:'A ribbon for you',action:'Untie the bow',label:'Gift tag',ending:'Retie the ribbon',closed:'Wrapped with love',exit:'lift'},
  movie:{Object:Movie,title:'Your opening scene',action:'Tap the clapper',label:'Production slate',ending:'Call the final take',closed:'That’s a wrap',exit:'cut'},
  universe:{Object:Universe,title:'Written in the stars',action:'Turn the star dial',label:'Celestial coordinates',ending:'Set the stars to rest',closed:'Under the same stars',exit:'orbit'},
  museum:{Object:Museum,title:'The private collection',action:'Open the gallery doors',label:'Visitor pass',ending:'Close the gallery',closed:'The collection is yours',exit:'walk'},
};
