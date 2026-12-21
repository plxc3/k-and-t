// Relight only the printed paper. A relief map carries the engraved edges,
// gold leaf and wax, registered to the actual first frame of each film.
(()=>{
 const wrap=document.querySelector('.wrap'),canvas=wrap.querySelector('canvas');
 const root=document.documentElement, reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const wide=matchMedia('(min-aspect-ratio:5/6)');
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
 if(!gl)return;
 const program=gl.createProgram();
 function shader(type,code){
   const s=gl.createShader(type);
   gl.shaderSource(s,code);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
   gl.attachShader(program,s);
   gl.deleteShader(s);
 }
 shader(gl.VERTEX_SHADER,`
   attribute vec2 a;varying vec2 screen;
   void main(){gl_Position=vec4(a,0.,1.);screen=vec2(.5+.5*a.x,.5-.5*a.y);}`);
 shader(gl.FRAGMENT_SHADER,`
   precision highp float;
   varying vec2 screen;
   uniform sampler2D letter,relief,leaves;
   uniform vec2 ratio,hand;
   uniform float time,aspect;
   float sq(float a){return a*a;}
   void main(){
     vec2 uv=(screen-.5)*ratio+.5;
     vec3 ink=texture2D(letter,uv).rgb;
     vec3 layers=texture2D(relief,uv).rgb;
     float t=time;
     float engraved=layers.r-.5,foil=layers.g,wax=layers.b;
     vec2 p=(uv-vec2(.5,.475))*vec2(aspect,1.);
     vec2 palm=hand-.5;
     vec2 pos=screen-.5;
     // A defocused branch moves a little faster than the diffused window light.
     vec2 wind=vec2(.043*sin(t*.86+pos.y*4.)+.022*sin(t*1.25-pos.x*3.),
                    .036*cos(t*.77+pos.x*3.)+.019*sin(t*1.33+pos.y*3.));
     vec2 shadePos=pos*.99+.5+wind-.06*palm;
     float shadow=texture2D(leaves,shadePos).r*.78+texture2D(leaves,shadePos*1.1+vec2(.13,-.22)-wind).r*.22;
     float s=screen.x+.57*screen.y-.09*palm.x+.055*palm.y;
     float sway=.32*sin(.65*t+.16)+.056*cos(1.1*t);
     float light=exp(-sq((s-.62-sway)*4.6))+.48*exp(-sq((s-1.02-sway)*10.2));
     float fringe=exp(-sq((s-.465-sway)*23.));
     vec3 white=vec3(1.,.85,.63);
     vec3 c=ink*(.959+.049*light+.016*fringe);
     c-=vec3(.118,.144,.145)*shadow*(.88+.23*sin(.86*t));
     c+=vec3(.038,.023,.01)*light*(1.-.64*shadow);
     c+=engraved*(.08*light+.14*sin(t*.95+uv.x*2.-uv.y*2.))*(1.-.6*wax);
     // The gilded lettering has a much tighter highlight than the cotton paper.
     float gleam=.78+.67*sin(t*1.015-1.29)+.22*palm.x;
     float stroke=s-gleam;
     c+=vec3(.74,.57,.29)*foil*(.61*exp(-sq(stroke*12.))+.38*exp(-sq(stroke*33.)));
     float rim=exp(-sq((length(p)-.061)*102.));
     c+=wax*vec3(.15,.073,.046)*rim*(.5+.5*sin(t*1.86-19.*p.x+24.*p.y));
     float az=3.6+.64*sin(.95*t-.94);
     vec2 spark=p-vec2(cos(az),sin(az))*.079;
     float burst=pow(max(0.,cos(1.39*t-1.7)),9.);
     float star=exp(-abs(spark.x)*68.-abs(spark.y)*1300.)+.68*exp(-abs(spark.y)*83.-abs(spark.x)*1240.);
     c+=white*(star*1.08+.37*exp(-length(spark)*118.))*burst;
     c+=vec3(.23,.125,.08)*exp(-sq((p.x+p.y*.4-.118*sin(1.42*t-1.05))*55.))*wax;
     // A very faint dispersed edge crosses one side of the folded paper.
     float refr=s-.02*cos(uv.y*9.+t*.8)+sway-.77;
     vec3 prism=vec3(exp(-sq((refr-.016)*43.)),exp(-sq(refr*41.)),exp(-sq((refr+.018)*43.)));
     c+=(prism-.42)*.064*smoothstep(.2,.5,length(pos))*light;
     gl_FragColor=vec4(c,1.);
   }`);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
 gl.useProgram(program);
 const loc=k=>gl.getUniformLocation(program,k);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const a=gl.getAttribLocation(program,'a');
 gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const samplers=['letter','relief','leaves'].map((name,i)=>{
   gl.uniform1i(loc(name),i);return gl.createTexture();
 });
 const time=loc('time'),rat=loc('ratio'),aspect=loc('aspect'),hand=loc('hand');
 let current='',token=0,ratio=1,loop=0,last=0,origin=0;
 let aim=[.5,.5],pos=[.5,.5];
 const active=()=>!document.hidden && !reduce.matches && root.classList.contains('first') && !gl.isContextLost();
 function fit(){
   const {clientWidth:w,clientHeight:h}=wrap;
   const scale=Math.min(devicePixelRatio||1,1536/Math.max(w,h));
   canvas.width=Math.round(scale*w);canvas.height=Math.round(scale*h);
   gl.viewport(0,0,canvas.width,canvas.height);
   const r=(w/h)/ratio;
   gl.uniform2f(rat,Math.min(1,r),Math.min(1,1/r));
   gl.uniform1f(aspect,ratio);
 }
 function draw(ms){
   loop=0;
   if(!active()||!current)return;
   if(ms-last>38 || !last){
     if(!origin)origin=ms;
     last=ms;
     gl.uniform1f(time,(ms-origin)*.001);
     pos=pos.map((v,i)=>v+(aim[i]-v)*.14);
     gl.uniform2f(hand,...pos);
     gl.drawArrays(gl.TRIANGLES,0,3);
     wrap.classList.add('lit');
   }
   loop=requestAnimationFrame(draw);
 }
 const source=url=>new Promise((resolve,reject)=>{
   const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=url;
 });
 async function setup(){
   cancelAnimationFrame(loop);loop=0;
   if(!active()){if(reduce.matches)wrap.classList.remove('lit');return;}
   const key=wide.matches?'horizon':'prism';
   if(current!==key){
     const mark=++token;current='';wrap.classList.remove('lit');
     try{
       const imgs=await Promise.all([source('images/'+key+'-letter.webp'),source('images/'+key+'-relief.webp'),source('images/canopy.webp')]);
       if(mark!==token)return;
       imgs.forEach((im,i)=>{
         gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,samplers[i]);
         gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
         gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
         gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
         gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
         gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);
       });
       ratio=imgs[0].width/imgs[0].height;current=key;
     }catch{return;}
   }
   last=0;fit();loop=requestAnimationFrame(draw);
 }
 canvas.addEventListener('webglcontextlost',()=>wrap.classList.remove('lit'));
 window.addEventListener('pointermove',e=>{if(active())aim=[e.clientX/innerWidth,e.clientY/innerHeight]},{passive:true});
 document.addEventListener('visibilitychange',setup);
 window.addEventListener('resize',setup,{passive:true});
 new MutationObserver(setup).observe(root,{attributes:true,attributeFilter:['class']});
 if(reduce.addEventListener)reduce.addEventListener('change',setup);
 setup();
})();
