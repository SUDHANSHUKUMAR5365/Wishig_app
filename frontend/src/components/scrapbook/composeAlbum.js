const strategies = {
  diary: {capacity:4,axis:'column',tilt:1.1}, cinematic:{capacity:4,axis:'row',tilt:0},
  film:{capacity:4,axis:'row',tilt:0}, letters:{capacity:4,axis:'column',tilt:.65},
  polaroid:{capacity:4,axis:'row',tilt:1.25},gift:{capacity:4,axis:'column',tilt:.7},
  movie:{capacity:4,axis:'row',tilt:0},universe:{capacity:4,axis:'column',tilt:.65},
  museum:{capacity:4,axis:'row',tilt:0}
};

export function composeAlbum(id,photos) {
  if (!photos.length) return [];
  const pages=Math.ceil(photos.length/strategies[id].capacity);
  const base=Math.floor(photos.length/pages);
  let start=0;
  return Array.from({length:pages},(_,page)=>{
    const size=base+Number(page<photos.length%pages);
    const items=photos.slice(start,start+size).map((photo,i)=>({photo,index:start+i}));
    start+=size;
    return {theme:id,items,caption:size===1?items[0].photo.caption:''};
  });
}

// Evaluate all ordered horizontal and vertical subdivisions (at most four prints).
function candidates(ratios,start=0,end=ratios.length) {
  if(end-start===1)return [{ratio:ratios[start],index:start}];
  const options=[];
  for(let split=start+1;split<end;split++){
    for(const a of candidates(ratios,start,split))for(const b of candidates(ratios,split,end)){
      options.push({a,b,axis:'row',ratio:a.ratio+b.ratio},
        {a,b,axis:'column',ratio:1/(1/a.ratio+1/b.ratio)});
    }
  }
  return options;
}

function place(node,x,y,w,h,gap,boxes){
  if(!node.axis){boxes[node.index]={x,y,w,h};return;}
  if(node.axis==='row'){
    const first=(w-gap)*node.a.ratio/node.ratio;
    place(node.a,x,y,first,h,gap,boxes);
    place(node.b,x+first+gap,y,w-first-gap,h,gap,boxes);
  }else{
    const first=(h-gap)*node.ratio/node.a.ratio;
    place(node.a,x,y,w,first,gap,boxes);
    place(node.b,x,y+first+gap,w,h-first-gap,gap,boxes);
  }
}

export function arrangeScene(scene,width,height,ratios,captions){
  const style=strategies[scene.theme],gap=Math.max(5,Math.min(16,width*.022));
  const edge=gap*.6,available=Math.max(1,width-2*edge),heightLimit=Math.max(96,height-2*edge);
  const frameRatios=ratios.map((ratio,i)=>1/(1/ratio+(captions[i]?0.105:0)));
  let best;
  for(const tree of candidates(frameRatios)){
    const h=Math.min(heightLimit,available/tree.ratio);
    const w=Math.min(available,h*tree.ratio);
    const boxes=[];place(tree,(width-w)/2,edge,w,h,gap,boxes);
    const areas=boxes.map((box,i)=>{
      const innerW=Math.max(1,box.w-8);
      const lines=Math.ceil(captions[i]*7/innerW);
      const imageH=Math.max(1,box.h-8-Math.min(lines,3)*20);
      const imageW=Math.min(innerW,imageH*ratios[i]);
      return imageW*imageW/ratios[i];
    });
    const total=areas.reduce((sum,a)=>sum+a,0),smallest=Math.min(...areas);
    // A packed page with two miniature portraits is worse than a balanced spread.
    const equalShare=available*heightLimit/boxes.length;
    const shortfall=areas.reduce((sum,area)=>sum+Math.max(0,equalShare*.48-area),0);
    const score=total+2.25*smallest-2.8*shortfall+(tree.axis===style.axis?.026*total:0)
      +(boxes.length===3?.11*areas[0]:0);
    if(!best||score>best.score)best={score,height:h+2*edge,boxes:boxes.map((b,i)=>({...b,
      angle:style.tilt*(i%2===0?-1:1)*Math.min(1,160/Math.max(b.w,b.h))}))};
  }
  return best;
}
