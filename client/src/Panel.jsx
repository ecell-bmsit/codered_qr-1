import './panel.css';
import {useEffect,useRef} from 'react';

function Cabinet(){
  const ref=useRef(null);
  useEffect(()=>{
    const canvas=ref.current;
    let disposed=false, cleanup;
    import('three').then(T=>{
      if(disposed)return;
      const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
      if(!gl)return;
      const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true});
      const scene=new T.Scene();
      const camera=new T.OrthographicCamera(-288,288,512,-512,1,1500);
      camera.position.z=900;
      // Model the face in source pixels so the original UVs register at rest.
      const geometry=new T.PlaneGeometry(576,1024,144,256);
      const pos=geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i)+288,y=512-pos.getY(i);
        const dome=(cx,cy,w,h)=>Math.max(0,1-((x-cx)/w)**2-((y-cy)/h)**2);
        const recess=[158,392].reduce((d,c)=>d+dome(c,94,68,32)+dome(c,227,68,61),0);
        pos.setZ(i,32*dome(288,558,248,210)-12*recess+
          46*Math.sqrt(dome(124,772,32,31))+26*(dome(348,826,30,32)+dome(464,826,28,30)));
      }
      const texture=new T.TextureLoader().load('/cabinet.png',()=>{
        if(!disposed){draw();canvas.style.opacity='1';}
      });
      texture.colorSpace=T.SRGBColorSpace;
      const material=new T.MeshBasicMaterial({map:texture});
      const face=new T.Mesh(geometry,material);
      scene.add(face);
      const draw=()=>renderer.render(scene,camera);
      const resize=new ResizeObserver(()=>{
        renderer.setPixelRatio(Math.min(devicePixelRatio,2));
        renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
        draw();
      });
      resize.observe(canvas);
      const host=canvas.parentElement;
      function tilt(e){
        const r=canvas.getBoundingClientRect();
        const active=e.type==='pointermove'&&e.pointerType==='mouse'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
        face.rotation.y=active?((e.clientX-r.left)/r.width-.5)*.15:0;
        face.rotation.x=active?((e.clientY-r.top)/r.height-.5)*.15:0;
        draw();
      }
      host.addEventListener('pointermove',tilt);
      host.addEventListener('pointerleave',tilt);
      cleanup=()=>{
        resize.disconnect();
        host.removeEventListener('pointermove',tilt);
        host.removeEventListener('pointerleave',tilt);
        geometry.dispose();material.dispose();texture.dispose();renderer.dispose();
      };
    }).catch(error=>console.warn('Using flat cabinet fallback',error));
    return ()=>{disposed=true;cleanup?.();};
  },[]);
  return <canvas ref={ref} aria-hidden="true" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',opacity:0}}/>;
}

export function Panel({labels,values}){
  return <><Cabinet/>{labels.map((label,index)=><div className={`meter slot-${index}`} key={label}>
    <span>{label}</span>
    <div>{values[index]}</div>
  </div>)}</>;
}
