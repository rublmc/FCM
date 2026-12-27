import {clubOps} from './kernel.js';
import {createStadiumScene} from './stadium-scene.js';
import {escape as e} from './ui.js';

export function showStadiumViewer(show){
  const stadium=clubOps.stadium(),s=stadium.facilities;
  const title=e(stadium.stadium.name),capacity=s.capacity.toLocaleString('de-DE');
  show(stadium.stadium.name,`<div class="stadium-viewer"><canvas width="860" height="538" role="img" aria-label="${title} · ${capacity} Plätze"></canvas>
    <div class="toolbar"><button type="button" data-turn="-1" aria-label="Nach links drehen">←</button>
    <button type="button" data-rotate aria-pressed="false">Automatisch drehen</button>
    <button type="button" data-turn="1" aria-label="Nach rechts drehen">→</button></div>
    <p>${capacity} Plätze · ${s.standing.toLocaleString('de-DE')} Stehplätze · ${s.seated.toLocaleString('de-DE')} Sitzplätze</p>
    ${!s.roof&&s.capacity>=6000?'<button type="button" data-roof aria-pressed="false">Vorschau mit Komplettdach</button>':''}</div>`);
  const root=document.querySelector('.stadium-viewer'), canvas=root.querySelector('canvas'),dialog=root.closest('dialog');
  const paint=createStadiumScene(canvas,stadium),autoButton=root.querySelector('[data-rotate]');
  const width=Math.round(Math.min(1100,canvas.clientWidth*Math.min(devicePixelRatio,2)));
  if(width>0){canvas.width=width;canvas.height=Math.round(width*0.625);}
  let angle=0,raf=0,last=0,auto=false,roof=false,drag;
  const draw=()=>paint(angle,roof);
  function stop(){
    auto=false;cancelAnimationFrame(raf);raf=0;autoButton.setAttribute('aria-pressed','false');
  }
  function spin(time){
    if(!auto||!root.isConnected||!dialog.open||document.hidden){stop();return;}
    if(time-last>=45){angle=(angle+.025)%(2*Math.PI);draw();last=time;}
    raf=requestAnimationFrame(spin);
  }
  autoButton.addEventListener('click',()=>{
    if(auto){stop();return;}
    auto=true;autoButton.setAttribute('aria-pressed','true');raf=requestAnimationFrame(spin);
  });
  root.querySelectorAll('[data-turn]').forEach(button=>button.addEventListener('click',()=>{
    stop();angle+=Number(button.dataset.turn)*Math.PI/8;draw();
  }));
  root.querySelector('[data-roof]')?.addEventListener('click',event=>{
    roof=!roof;event.currentTarget.setAttribute('aria-pressed',String(roof));draw();
  });
  canvas.addEventListener('pointerdown',event=>{
    if(drag||!event.isPrimary||event.button!==0)return;
    event.preventDefault();stop();
    canvas.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX};
  },{passive:false});
  canvas.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    event.preventDefault();
    angle+=(event.clientX-drag.x)*Math.PI/canvas.clientWidth;
    drag.x=event.clientX;
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(root.isConnected&&dialog.open)draw();});
  },{passive:false});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,event=>{
    if(drag?.id===event.pointerId)drag=null;
  });
  dialog.addEventListener('close',stop,{once:true});
  draw();
}
