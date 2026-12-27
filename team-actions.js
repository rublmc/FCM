import {openFormationEditor} from './formation-editor.js';
import {core, team} from './kernel.js';
import {playerDialog, view, filterRoster} from './team.js';
import {escape as e} from './ui.js';

export function connectTeam({show,refresh}) {
  const update=()=>{
    const details=[...document.querySelectorAll('#content details')].map(node=>node.open);
    refresh();
    document.querySelectorAll('#content details').forEach((node,i)=>{node.open=!!details[i]});
  };
  function profile(id,message) {show(...playerDialog(id,message));}
  function error(err) {show('Aktion nicht ausgeführt','<p>'+e(err.message)+'</p>');}
  async function run(action) {
    try {await action()} catch (err) {error(err)}
  }
  const commands = {
    member:id=>profile(decodeURIComponent(id)),
    'talk-member':(raw,key)=>{const id=decodeURIComponent(raw);const result=team.talk(id,key);update();profile(id,result.text)},
    'sort-direction':()=>{view.direction*=-1;update()},
    'cancel-pick':()=>{view.selected=null;update()},
    'pick-slot':(zone,key)=>{
      if(view.editing)return;
      if(!view.selected||(view.selected[0]==='stands'&&zone==='stands')) view.selected=[zone,key];
      else {
        const first=view.selected.map(decodeURIComponent);
        view.selected=null;
        if(first[0]!==zone||first[1]!==decodeURIComponent(key)) team.swap(first,[zone,decodeURIComponent(key)]);
      }
      update();
    },
    'formation-edit':()=>openFormationEditor(show,update),
    'tactic-action':key=>{team.tactic(key);view.selected=null;view.editing=false;update()},
    'apply-philosophy':()=>{team.tactic('philosophy',view.philosophy||team.tactics().philosophy);update()},
    'captain-vote':()=>{if(confirm('Die Mannschaft wählt ihren Kapitän. Abstimmung starten?')){team.tactic('vote');update()}},
    'train-action':key=>{team.train(key);update()},
  };
  document.addEventListener('change',event=>{
    const control=event.target;
    if(!control.dataset.team)return;
    const [field,key]=control.dataset.team.split(':');
    const value=control.value;
    run(async()=>{
      switch(field){
        case 'group':view.group=value;filterRoster();return;
        case 'sort':view.sort=value;view.direction=['pos','contract','nation'].includes(value)?1:-1;break;
        case 'philosophy':view.philosophy=value;return;
        case 'train-sort':view.trainSort=value;break;
        case 'arrows':view.arrows=control.checked;break;
        case 'preference':await core.preference(key,control.checked);return;
        case 'tactic':team.tactic(key,value);view.selected=null;view.editing=false;break;
        case 'field':case 'role':case 'duty':case 'standard':team.tactic(field,key,value);break;
        case 'captain':
          if(!confirm('Den bisherigen Kapitän ablösen?')){update();return}
          team.tactic(field,value);break;
        case 'vice':team.tactic(field,value);break;
        case 'train':team.train(key,value);break;
        case 'unit':team.train(field,key,value);break;
      }
      update();
    });
  });
  document.addEventListener('input',event=>{
    if(event.target.hasAttribute('data-roster-query')){
      view.query=event.target.value;
      filterRoster();
    }
  });
  let dragged=null;
  const slotFor=event=>event.target.closest('[data-action^="pick-slot:"]');
  document.addEventListener('dragstart',event=>{
    const slot=slotFor(event);
    if(!slot || view.editing) return;
    dragged=slot.dataset.action.split(':').slice(1).map(decodeURIComponent);
    event.dataTransfer.setData('text/plain',slot.getAttribute('aria-label')||'Spieler');
    event.dataTransfer.effectAllowed='move';
  });
  document.addEventListener('dragend',()=>{dragged=null});
  document.addEventListener('dragover',event=>{if(dragged&&slotFor(event))event.preventDefault()});
  document.addEventListener('drop',event=>{
    const slot=slotFor(event);
    if(!dragged||!slot)return;
    event.preventDefault();
    const from=dragged, to=slot.dataset.action.split(':').slice(1).map(decodeURIComponent);
    dragged=null;
    run(()=>{team.swap(from,to);view.selected=null;update()});
  });
  return action=>{
    const [key,...args]=action.split(':');
    if(!Object.hasOwn(commands,key))return false;
    run(()=>commands[key](...args));
    return true;
  };
}
