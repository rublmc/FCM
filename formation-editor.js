import {formationEditor as engine} from './kernel.js';
import {escape as e} from './ui.js';

export function openFormationEditor(show,refresh){
  const draft=engine.read();
  const role=(c,i)=>engine.position(c.x,c.y,i).role;
  show('Eigene Formation',`<form class="formation-editor">
    <label class="field">Formationsname<input name="formationName" maxlength="40" value="${e(draft.name)}"></label>
    <p>Positionen mit Finger oder Maus verschieben. Mit der Tastatur die Pfeiltasten verwenden. Der Torwart bleibt fest.</p>
    <div class="pitch formation-board" aria-label="Formationsspielfeld"><div class="midline"></div><div class="circle"></div><div class="box upper"></div><div class="box lower"></div>
      ${draft.coords.map((c,i)=>`<button type="button" class="formation-marker" data-slot="${i}" style="left:${c.x}%;top:${c.y}%" ${i===0?'disabled':''} aria-label="Position ${i+1}: ${role(c,i)}">${role(c,i)}</button>`).join('')}
    </div><div class="toolbar"><button type="submit" class="primary">Speichern</button><button type="button" data-discard>Abbrechen</button></div>
  </form>`);
  const form=document.querySelector('.formation-editor'), dialog=form.closest('dialog'), board=form.querySelector('.formation-board');
  const paint=(node,c)=>{
    node.style.left=c.x+'%';node.style.top=c.y+'%';
    node.textContent=c.role;node.setAttribute('aria-label',`Position ${Number(node.dataset.slot)+1}: ${c.role}`);
  };
  let drag;
  board.addEventListener('pointerdown',event=>{
    const node=event.target.closest('.formation-marker:not(:disabled)');
    if(!node||drag||!event.isPrimary||event.button!==0)return;
    event.preventDefault();
    const slot=Number(node.dataset.slot), rect=board.getBoundingClientRect();
    const c=draft.coords[slot];
    node.setPointerCapture(event.pointerId);
    drag={node,slot,rect,id:event.pointerId,offsetX:event.clientX-rect.left-c.x*rect.width/100,
      offsetY:event.clientY-rect.top-c.y*rect.height/100};
    node.classList.add('moving');
  },{passive:false});
  board.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return;
    const {node,slot,rect,offsetX,offsetY}=drag;
    event.preventDefault();
    drag.next=engine.position((event.clientX-rect.left-offsetX)*100/rect.width,(event.clientY-rect.top-offsetY)*100/rect.height,slot);
    paint(node,drag.next);
  },{passive:false});
  function end(event){
    if(drag?.id!==event.pointerId)return;
    const {node,slot,next}=drag;
    if(next&&event.type==='pointerup')draft.coords[slot]=next;
    else if(next)paint(node,{...draft.coords[slot],role:role(draft.coords[slot],slot)});
    node.classList.remove('moving');
    drag=null;
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])board.addEventListener(name,end);
  board.addEventListener('keydown',event=>{
    const direction={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]}[event.key];
    const slot=Number(event.target.dataset.slot);
    if(!direction||!slot)return;
    event.preventDefault();
    const {x,y}=draft.coords[slot], next=engine.position(x+direction[0],y+direction[1],slot);
    draft.coords[slot]=next;paint(event.target,next);
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(drag)return;
    engine.save(form.elements.formationName.value,draft.coords);
    dialog.close();refresh();
  });
  form.querySelector('[data-discard]').addEventListener('click',()=>dialog.close());
}
