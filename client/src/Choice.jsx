import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

function itemsOf(options){
  return options.map(item=>Array.isArray(item)?{value:item[0],label:item[1]}:{value:item,label:item.charAt(0).toUpperCase()+item.slice(1)});
}

export function Choice({id,name,options,defaultValue}){
  const autoId=useId();
  const controlId=id||autoId;
  const listId=`${controlId}-list`;
  const items=itemsOf(options);
  const initial=defaultValue??items[0].value;
  const button=useRef(null);
  const list=useRef(null);
  const native=useRef(null);
  const [value,setValue]=useState(initial);
  const [open,setOpen]=useState(false);
  const [active,setActive]=useState(()=>Math.max(0,items.findIndex(item=>item.value===initial)));
  const [box,setBox]=useState(null);
  const [theme,setTheme]=useState('staff');
  const current=items.find(item=>item.value===value)||items[0];

  function choose(next){
    setValue(next);
    if(native.current)native.current.value=next;
    setOpen(false);
    button.current?.focus();
  }

  function show(){
    setTheme(button.current?.closest('.tv-world')?'tv':'staff');
    setActive(Math.max(0,items.findIndex(item=>item.value===value)));
    setOpen(true);
  }

  useEffect(()=>{
    const form=native.current?.form;
    if(!form)return;
    const reset=()=>{
      setValue(initial);
      if(native.current)native.current.value=initial;
      setOpen(false);
    };
    form.addEventListener('reset',reset);
    return ()=>form.removeEventListener('reset',reset);
  },[initial]);

  useLayoutEffect(()=>{
    if(!open){setBox(null);return;}
    function place(){
      const trigger=button.current;
      const node=list.current;
      if(!trigger||!node)return;
      const rect=trigger.getBoundingClientRect();
      const previousWidth=node.style.width;
      const previousMin=node.style.minWidth;
      node.style.minWidth='0px';
      node.style.width='max-content';
      const natural=Math.ceil(node.getBoundingClientRect().width);
      node.style.width=previousWidth;
      node.style.minWidth=previousMin;
      const width=Math.min(Math.max(Math.round(rect.width),natural),Math.max(0,window.innerWidth-16));
      let left=Math.round(rect.left);
      if(left+width>window.innerWidth-8)left=Math.max(8,window.innerWidth-width-8);
      const height=node.offsetHeight||0;
      const below=window.innerHeight-rect.bottom;
      const up=below<height+8&&rect.top>below;
      const raw=up?rect.top-height-4:rect.bottom+4;
      const top=Math.max(8,Math.min(raw,window.innerHeight-height-8));
      const next={left,width,top:Math.round(top)};
      setBox(current=>current&&current.left===next.left&&current.top===next.top&&current.width===next.width?current:next);
    }
    place();
    const observer=new ResizeObserver(place);
    if(list.current)observer.observe(list.current);
    window.addEventListener('resize',place);
    window.addEventListener('scroll',place,true);
    return ()=>{
      observer.disconnect();
      window.removeEventListener('resize',place);
      window.removeEventListener('scroll',place,true);
    };
  },[open,items.length,theme]);

  useEffect(()=>{
    if(!open)return;
    function onPointer(event){
      if(button.current?.contains(event.target)||list.current?.contains(event.target))return;
      setOpen(false);
    }
    function onKey(event){
      if(event.key!=='Escape')return;
      event.preventDefault();
      setOpen(false);
      button.current?.focus();
    }
    document.addEventListener('pointerdown',onPointer);
    document.addEventListener('keydown',onKey);
    return ()=>{
      document.removeEventListener('pointerdown',onPointer);
      document.removeEventListener('keydown',onKey);
    };
  },[open]);

  function onButtonKey(event){
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();
      if(!open){show();return;}
      const delta=event.key==='ArrowDown'?1:-1;
      setActive(index=>(index+delta+items.length)%items.length);
      return;
    }
    if(event.key==='Home'&&open){event.preventDefault();setActive(0);return;}
    if(event.key==='End'&&open){event.preventDefault();setActive(items.length-1);return;}
    if((event.key==='Enter'||event.key===' ')&&open){
      event.preventDefault();
      choose(items[active].value);
    }
  }

  return <>
    <select ref={native} className="choice-native" name={name} defaultValue={initial} tabIndex={-1} aria-hidden="true">
      {items.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
    </select>
    <button ref={button} type="button" id={controlId} className="choice-button" aria-haspopup="listbox" aria-expanded={open} aria-controls={open?listId:undefined} aria-activedescendant={open?`${listId}-${items[active].value}`:undefined} onClick={()=>open?setOpen(false):show()} onKeyDown={onButtonKey}>
      <span>{current.label}</span>
      <svg className="choice-caret" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.2 4.2 6 8l3.8-3.8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square"/></svg>
    </button>
    {open&&createPortal(
      <ul ref={list} id={listId} className={`choice-list is-${theme}`} role="listbox" aria-labelledby={controlId} style={box?{left:box.left,top:box.top,width:box.width,visibility:'visible'}:{visibility:'hidden'}}>
        {items.map((item,index)=><li key={item.value} id={`${listId}-${item.value}`} role="option" aria-selected={item.value===value} className={index===active?'is-active':''} onMouseEnter={()=>setActive(index)} onPointerDown={event=>{event.preventDefault();choose(item.value);}}>{item.label}</li>)}
      </ul>,
      document.body
    )}
  </>;
}
