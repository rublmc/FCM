// Display geometry follows the original capacity thresholds. Dimensions are visual only.
const fieldLength=52.5, fieldWidth=34;
const sides=[
  {point:(u,d,h)=>[u,41+d,h], length:59.5, light:1},
  {point:(u,d,h)=>[-u,-41-d,h], length:59.5, light:.76},
  {point:(u,d,h)=>[59.5+d,u,h], length:41, light:.9},
  {point:(u,d,h)=>[-59.5-d,-u,h], length:41, light:.72}
];

function tint(color,factor){
  const n=Number.parseInt(color.slice(1),16);
  return 'rgb('+[16,8,0].map(shift=>Math.min(255,Math.round(((n>>shift)&255)*factor))).join(',')+')';
}

function buildMesh({facilities,project,colors},preview){
  const faces=[], markings=[];
  const face=(points,color,bias=0)=>faces.push({points,color,bias});
  const ground=(x0,y0,x1,y1,color)=>face([[x0,y0,0],[x1,y0,0],[x1,y1,0],[x0,y1,0]],color);
  const c=facilities.capacity, tier=c<12000?1:c<30000?2:c<60000?3:c<100000?4:3;
  const kitColor=/^#[0-9a-f]{6}$/i.test(colors[0])?colors[0]:'#348aac';
  const clubColor=parseInt(kitColor.slice(1),16)<0x202020?'#348aac':kitColor;
  const canopies=facilities.roof||preview;
  // Approximate row depth for a fixed pitch. Wider
  // outer rows and standing areas fit more spectators at the same depth.
  const standingShare=Math.max(0,Math.min(1,(facilities.standing||0)/c));
  const size=Math.sqrt(c/75000);
  const outer=Math.min(63,Math.max(6,63*size-9)*(1-.14*standingShare));
  const riseTotal=outer*(.44+.18*Math.min(size,1.15));
  const closed=c>=30000;
  const plazaX=59.5+outer+9, plazaY=41+outer+9;
  ground(-plazaX,-plazaY,plazaX,-fieldWidth,'#34454e');
  ground(-plazaX,fieldWidth,plazaX,plazaY,'#34454e');
  ground(-plazaX,-fieldWidth,-fieldLength,fieldWidth,'#34454e');
  ground(fieldLength,-fieldWidth,plazaX,fieldWidth,'#34454e');
  for(let i=0;i<12;i++){
    const x=-fieldLength+i*fieldLength/6;
    ground(x,-fieldWidth,x+fieldLength/6,fieldWidth,i%2?'#357d51':'#3e8959');
    faces.at(-1).bias=-.25;
  }
  const line=(points,closed=false)=>markings.push({points:points.map(([x,y])=>[x,y,.04]),closed});
  const rectangle=(x0,y0,x1,y1)=>line([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],true);
  rectangle(-fieldLength,-fieldWidth,fieldLength,fieldWidth);
  line([[0,-fieldWidth],[0,fieldWidth]]);
  line(Array.from({length:32},(_,i)=>[9.15*Math.cos(i*Math.PI/16),9.15*Math.sin(i*Math.PI/16)]),true);
  for(const sign of [-1,1]){
    rectangle(sign*fieldLength,-20.16,sign*36,20.16);
    rectangle(sign*fieldLength,-9.16,sign*47,9.16);
    const x=sign*fieldLength,post=3.66;
    face([[x,-post,0],[x+sign*.25,-post,0],[x+sign*.25,-post,2.44],[x,-post,2.44]],'#ebf2ed');
    face([[x,post,0],[x+sign*.25,post,0],[x+sign*.25,post,2.44],[x,post,2.44]],'#ebf2ed');
    face([[x,-post,2.44],[x,post,2.44],[x,post,2.54],[x,-post,2.54]],'#ebf2ed');
  }
  sides.forEach(({point,length,light},i)=>{
    if(c<6000&&i!==0||c<15000&&i>=2)return;
    const count=c<15000&&i!==0?1:i>=2&&!closed?Math.max(1,tier-1):tier;
    const span=length*Math.min(1,.46+c/27000);
    const factor=closed?1:(i===0?1:i===1?.8:.58);
    const depth=outer*factor/count, rise=riseTotal*factor/count;
    const finish=count*depth, top=count*rise+.9;
    const sections=Math.max(4,Math.round(span/9));
    const du=2*span/sections;
    const band=(u,v,d0,d1,h0,h1,color,bias)=>face([point(u,d0,h0),point(v,d0,h0),point(v,d1,h1),point(u,d1,h1)],color,bias);
    for(let j=0;j<sections;j++){
      const u=-span+j*du,v=u+du;
      for(let t=0;t<count;t++){
        const d=t*depth,h=.9+t*rise;
        for(let row=0;row<3;row++){
          const a=d+row*depth/3,b=d+(row+1)*depth/3,z=h+row*rise/3,z1=h+(row+1)*rise/3;
          const standing=t===0&&i!==0&&(facilities.standing/c)>(i===1?.35:.08);
          band(u+.42,v-.42,a,b,z,z,standing?'#889395':tint(clubColor,(j%4===0?.85:.66)*light));
          band(u+.42,v-.42,b,b,z,z1,'#253944');
          if(row===0)band(u,u+.42,d,d+depth,h,h+rise,'#74838a');
        }
        if(t===0&&i===0&&facilities.vipLevel){
          band(u+.5,v-.5,d+depth,d+depth,h+rise-.3,h+rise+.7,'#90c7dc',-.2);
        }
      }
      band(u,v,finish,finish,0,top,tint('#879da9',light));
      const entry=j%4===1;
      band(u+.5,v-.5,finish+.1,finish+.1,entry?.15:2.7,Math.max(3,top-.9),tint('#274b61',light),-.08);
      if(entry){
        band(u+.8,v-.8,finish,finish+2,2.8,2.8,'#9cc1d1',-.2);
        band(u+.7,v-.7,finish+.1,finish+7,0,0,'#677c83',-.2);
      }
      band(u,v,finish+.15,finish+.15,top-.85,top-.48,tint(clubColor,light),-.1);
      if(canopies){
        const inner=1;
        const roof=top+3.1;
        band(u,v,inner,finish+2,roof,roof+2,tint('#b1c6d2',light*(j%2?.94:1.04)),-140);
        band(u,v,inner,inner,roof-.65,roof,'#60859b',-140);
        band(u+.12,u+.45,finish+.2,finish+.2,0,roof+1,'#526976',-.2);
      }
    }
    if(!closed)for(const u of [-span,span]){
      face([point(u,0,0),point(u,finish,0),point(u,finish,top),point(u,0,.9)],tint('#536e7d',light));
    }
    if(project&&i===1){
      band(-9,9,finish+2,finish+7,0,0,'#9b7542',-.5);
      band(-9,9,finish+7,finish+7,0,2,'#d9aa67');
      band(-8,-7,finish+4,finish+4,0,17,'#ecbc60');
      band(-8,12,finish+4,finish+4,16,17,'#ecbc60');
    }
  });
  // Four curved end sections close the upper bowl; no per-seat objects.
  if(closed)for(const sx of [-1,1])for(const sy of [-1,1]){
    const corner=(angle,d,z)=>[sx*(59.5+d*Math.cos(angle)),sy*(41+d*Math.sin(angle)),z];
    for(let k=0;k<4;k++){
      const a=k*Math.PI/8,b=a+Math.PI/8;
      const strip=(d0,d1,z0,z1,color,bias=0)=>face([corner(a,d0,z0),corner(b,d0,z0),corner(b,d1,z1),corner(a,d1,z1)],color,bias);
      for(let t=0;t<tier;t++){
        const d=outer*t/tier,next=outer*(t+1)/tier,z=.9+riseTotal*t/tier;
        strip(d,next,z,z+riseTotal/tier-.6,tint(clubColor,k%2?.62:.77));
        strip(next,next,z+riseTotal/tier-.6,z+riseTotal/tier,'#9cc1d1');
      }
      strip(outer,outer,0,riseTotal+.9,k%2?'#526976':'#456071');
      strip(outer+.1,outer+.1,3,riseTotal-.3,'#274b61');
      if(canopies)strip(1,outer+2,riseTotal+4,riseTotal+6,k%2?'#92acbb':'#afc2ce',-140);
    }
  }
  return {faces,markings};
}

export function createStadiumScene(canvas, stadium){
  const context=canvas.getContext('2d',{alpha:false});
  const meshes=new Map();
  return (angle,preview=false)=>{
    if(!meshes.has(preview))meshes.set(preview,buildMesh(stadium,preview));
    const {faces,markings}=meshes.get(preview);
    const w=canvas.width,h=canvas.height, a=angle+.52, ca=Math.cos(a), sa=Math.sin(a);
    const distance=323+Math.min(90,stadium.facilities.capacity/1050), tilt=.68;
    const project=([x,y,z])=>{
      const u=x*ca-y*sa, v=x*sa+y*ca;
      const depth=distance+v*Math.cos(tilt)-z*Math.sin(tilt);
      const scale=w*1.02/depth;
      return [w/2+u*scale,h*.46-(v*Math.sin(tilt)+z*Math.cos(tilt))*scale,depth];
    };
    const sky=context.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#1d3347');sky.addColorStop(.52,'#48636e');sky.addColorStop(1,'#192e3c');
    context.fillStyle=sky;context.fillRect(0,0,w,h);
    const shadow=context.createRadialGradient(w/2,h*.64,0,w/2,h*.64,w*.38);
    shadow.addColorStop(0,'#101e29');shadow.addColorStop(1,'#101e2900');
    context.fillStyle=shadow;context.fillRect(0,0,w,h);
    const path=(points,close=true)=>{
      context.beginPath();
      context.moveTo(points[0][0],points[0][1]);
      for(let i=1;i<points.length;i++)context.lineTo(points[i][0],points[i][1]);
      if(close)context.closePath();
    };
    const projected=faces.map(({points,color,bias})=>{
      const xy=points.map(project);
      return {xy,color,depth:xy.reduce((sum,p)=>sum+p[2],0)/xy.length+bias,ground:points.every(p=>p[2]===0)};
    });
    projected.sort((a,b)=>Number(b.ground)-Number(a.ground)||b.depth-a.depth);
    const draw=({xy,color})=>{path(xy);context.fillStyle=color;context.fill();};
    for(const f of projected)if(f.ground)draw(f);
    context.strokeStyle='#e2eddf';
    context.lineWidth=Math.max(1,w/580);
    for(const mark of markings){path(mark.points.map(project),mark.closed);context.stroke();}
    for(const f of projected)if(!f.ground)draw(f);
  };
}
