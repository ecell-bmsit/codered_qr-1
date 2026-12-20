import {useEffect,useRef} from 'react';

// A single, static Three.js pass. Grain lives in physical pixels, while the
// curved mask and reflections stay aligned to the tube as the cabinet resizes.
const fragmentShader=`
  varying vec2 vUv;
  uniform vec4 tube;
  void main(){
    vec2 p=(vUv-tube.xy)/tube.zw;
    p.x*=1.+.11*p.y*p.y+.05*p.y;
    float rim=max(abs(p.x),abs(p.y));
    float glass=1.-smoothstep(.96,1.04,rim);
    vec2 pixel=gl_FragCoord.xy;
    float grain=fract(52.982*fract(dot(pixel,vec2(.06711056,.00583715))))-.5;
    float scan=cos(pixel.y*2.0944)*.018;
    float light=exp(-18.*abs(rim-.96))*.16;
    float shine=smoothstep(.35,1.,p.y)*.08*glass;
    float tone=grain*.21+light+shine+scan*glass;
    vec3 tint=tone>0.?vec3(.84,1.,.74):vec3(.09,.015,.22);
    gl_FragColor=vec4(tint*abs(tone),abs(tone));
  }`;

export function TubeFinish({phone}){
  const ref=useRef(null);
  const redraw=useRef(null);
  const tube=useRef(null);
  useEffect(()=>{
    tube.current=phone?[.485,.614,.44,.303]:[.492,.492,.255,.416];
    redraw.current?.();
  },[phone]);
  useEffect(()=>{
    const canvas=ref.current;
    if(!canvas.getContext('webgl2',{alpha:true}))return;
    let disposed=false,cleanup;
    import('three').then(({WebGLRenderer,PlaneGeometry,ShaderMaterial,Mesh,Scene,Camera})=>{
      if(disposed)return;
      const renderer=new WebGLRenderer({canvas,alpha:true});
      const camera=new Camera();
      const scene=new Scene();
      const plane=new PlaneGeometry(2,2);
      const finish=new ShaderMaterial({
        uniforms:{tube:{value:tube.current}},
        vertexShader:`varying vec2 vUv;
          void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader
      });
      scene.add(new Mesh(plane,finish));
      function render(){
        finish.uniforms.tube.value=tube.current;
        renderer.setPixelRatio(Math.min(devicePixelRatio,2));
        renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
        renderer.render(scene,camera);
      }
      redraw.current=render;
      const observer=new ResizeObserver(render);
      observer.observe(canvas);
      canvas.addEventListener('webglcontextrestored',render);
      cleanup=()=>{
        redraw.current=null;
        observer.disconnect();
        canvas.removeEventListener('webglcontextrestored',render);
        plane.dispose();
        finish.dispose();
        renderer.dispose();
      };
    }).catch(()=>{/* The SVG includes the grid and phosphor even without WebGL. */});
    return ()=>{disposed=true;cleanup?.();};
  },[]);
  return <canvas ref={ref} className="cab-finish" aria-hidden="true"/>;
}
