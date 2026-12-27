import {useSyncExternalStore} from 'react';

// Which skin the arcade cabinet wears on the public /timer. It is kept outside the clock's own state, so
// changing the design only repaints the screen: the countdown never restarts.
export const DESIGNS=['cabinet','doomsday','desert'];
const KEY='timer-design';
const listeners=new Set();
let design=read();

function read(){
  try{
    const saved=localStorage.getItem(KEY);
    return DESIGNS.includes(saved)?saved:DESIGNS[0];
  }catch{return DESIGNS[0];}
}

export const designAfter=current=>DESIGNS[(DESIGNS.indexOf(current)+1)%DESIGNS.length];

export function nextDesign(){
  design=designAfter(design);
  try{localStorage.setItem(KEY,design);}catch{/* The choice just isn't remembered. */}
  listeners.forEach(notify=>notify());
}

const subscribe=notify=>{listeners.add(notify);return()=>listeners.delete(notify);};
export const useTimerDesign=()=>useSyncExternalStore(subscribe,()=>design);
