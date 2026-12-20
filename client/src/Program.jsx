import {useLayoutEffect,useRef,useState} from 'react';
import './program.css';

export function ProgramTabs({label,tabs,value,onChange}){
  function key(event){
    const index=tabs.findIndex(tab=>tab.id===value);
    const step=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0;
    if(!step)return;
    event.preventDefault();
    const next=tabs[(index+step+tabs.length)%tabs.length];
    onChange(next.id);
    event.currentTarget.querySelector(`[data-tab="${next.id}"]`)?.focus();
  }
  return <div className="program-tabs" role="tablist" aria-label={label} onKeyDown={key}
    style={{'--tab-count':tabs.length}}>
    {tabs.map(tab=><button key={tab.id} type="button" role="tab" data-tab={tab.id}
      id={`tab-${tab.id}`} aria-controls={`panel-${tab.id}`} aria-selected={tab.id===value}
      tabIndex={tab.id===value?0:-1} onClick={()=>onChange(tab.id)}>{tab.label}</button>)}
  </div>;
}

export function ProgramPanel({id,children,className=''}){
  return <section className={`program-panel ${className}`} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`}>
    {children}
  </section>;
}

// Splits a list into pages that fit the remaining glass, measured from a hidden copy.
export function Paged({items,render,label,className='',listClass=''}){
  const frame=useRef(null);
  const measure=useRef(null);
  const [pages,setPages]=useState([[0,items.length]]);
  const [page,setPage]=useState(0);
  useLayoutEffect(()=>{
    const node=frame.current;
    if(!node)return;
    function compute(){
      const room=node.clientHeight;
      const gap=parseFloat(getComputedStyle(measure.current).rowGap)||0;
      const heights=[...measure.current.children].map(child=>child.getBoundingClientRect().height);
      const next=[];
      let start=0,used=0;
      heights.forEach((height,index)=>{
        if(index>start&&used+gap+height>room+.5){next.push([start,index]);start=index;used=0;}
        used+=height+(index>start?gap:0);
      });
      next.push([start,heights.length]);
      setPages(current=>JSON.stringify(current)===JSON.stringify(next)?current:next);
    }
    compute();
    const observer=new ResizeObserver(compute);
    observer.observe(node);
    observer.observe(measure.current);
    return ()=>observer.disconnect();
  },[items]);
  const current=Math.min(page,pages.length-1);
  const [start,end]=pages[current]||[0,0];
  return <div className={`paged ${className}`}>
    <div className="paged-frame" ref={frame}>
      <div className={`paged-measure ${listClass}`} ref={measure} aria-hidden="true" inert="">{items.map((item,index)=>render(item,index,true))}</div>
      <div className={`paged-list ${listClass}`} aria-label={label}>{items.slice(start,end).map((item,index)=>render(item,start+index,false))}</div>
    </div>
    {pages.length>1&&<nav className="paged-controls" aria-label={`${label} pages`}>
      <button type="button" onClick={()=>setPage(current-1)} disabled={current===0}>Previous</button>
      <span aria-live="polite">{current+1} / {pages.length}</span>
      <button type="button" onClick={()=>setPage(current+1)} disabled={current===pages.length-1}>Next</button>
    </nav>}
  </div>;
}
