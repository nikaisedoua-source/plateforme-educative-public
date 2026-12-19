/* Les six mondes du savoir. Chaque monde se prépare la première fois qu'on l'ouvre et ne tourne que s'il est visible.
   Échanges avec l'application (lib/mondes.dart), en JSON : elle envoie « donnees » ; la page répond par un choix
   (« pret », « reviser », « neuves », « chapitre », « oeuvre », « lu »). Contours des terres : Natural Earth. */
'use strict';
const $=i=>document.getElementById(i),calm=matchMedia('(prefers-reduced-motion:reduce)').matches||/[?&]calme=1/.test(location.search),TAU=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),nb=(n,a,b)=>`${n} ${n>1?b:a}`;
const say=(type,more={})=>{if(parent!==window)parent.postMessage(JSON.stringify({type,...more}),location.origin)};
/** Texte avec formules $…$ : composées par KaTeX, texte brut si KaTeX manque. */
const write=(el,text)=>{el.replaceChildren();String(text).split(/(\$\$?[^$]+\$\$?)/).forEach(s=>{const m=/^\$\$?([^$]+)\$\$?$/.exec(s);if(m&&window.katex){const k=document.createElement('span');try{katex.render(m[1],k,{throwOnError:false})}catch(_){k.textContent=m[1]}el.append(k)}else el.append(s)})};
let data={etat:'attente',cartes:[],total:0,nouvelles:0,declin:.1542,chapitres:[],oeuvres:[],lus:[],prenom:''};
const worlds={},listen=[];
const scenes=[];
function scene(id,draw,setup){
  const el=$(id),v=el.querySelector('.v'),g=el.querySelector('.g'),o=el.querySelector('.o');
  const s={el,g,o,on:false,W:0,H:0,q:.85,slow:0,draw,x:o&&o.getContext('2d')};
  s.size=()=>{if(!v.clientWidth)return;s.W=v.clientWidth;s.H=v.clientHeight;s.wide=innerWidth>=900;s.cx=s.wide?s.W*.655:s.W/2;s.cy=s.H*(id==='nuit'&&!s.wide?.56:.5);s.d=Math.min(devicePixelRatio||1,2);
    if(o){o.width=s.W*s.d;o.height=s.H*s.d;s.x.setTransform(s.d,0,0,s.d,0,0)}
    if(g){g.width=Math.max(2,s.W*s.q|0);g.height=Math.max(2,s.H*s.q|0)}s.dirty=true};
  if(setup)setup(s);
  const ro=new ResizeObserver(s.size);ro.observe(v);s.size();
  const io=new IntersectionObserver(e=>{s.on=e[0].isIntersecting},{threshold:.12});io.observe(v);
  s.on=true;scenes.push(s);return s}
const sharp=(s,moving)=>{const q=moving?.6:Math.min(1.5,s.d);if(s.q!==q){s.q=q;s.size()}};
let last=0;
function loop(n){const dt=Math.min(.05,(n-last)/1000||.016);
  for(const s of scenes)if(s.on){s.draw(s,n/1000,dt);
    if(s.g&&s.heavy&&n-(s.since??=n)>1500){const gap=n-last,low=.5;if(gap<250){s.slow=gap>30?s.slow+1:Math.max(0,s.slow-.5);s.fast=gap<20?(s.fast||0)+1:0}if(s.slow>14&&s.q>low){s.q=Math.max(low,s.q*.78);s.slow=0;s.size()}else if(s.fast>240&&s.q<.85&&!s.back){s.back=true;s.q=.85;s.size()}}}
  last=n;requestAnimationFrame(loop)}
function gl(s,frag){const G=s.g.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true});if(!G){s.el.classList.add('sans');return null}
  const P=G.createProgram();for(const [t,c] of [[G.VERTEX_SHADER,'#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}'],[G.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;precision highp int;out vec4 O;uniform vec2 R;uniform vec3 C;uniform float T;\n'+frag]]){const h=G.createShader(t);G.shaderSource(h,c);G.compileShader(h);if(!G.getShaderParameter(h,G.COMPILE_STATUS)){console.error(G.getShaderInfoLog(h));s.el.classList.add('sans');return null};G.attachShader(P,h)}
  G.linkProgram(P);G.useProgram(P);G.bindBuffer(G.ARRAY_BUFFER,G.createBuffer());G.bufferData(G.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),G.STATIC_DRAW);G.enableVertexAttribArray(0);G.vertexAttribPointer(G.getAttribLocation(P,'a'),2,G.FLOAT,false,0,0);
  const u={},U=n=>u[n]??=G.getUniformLocation(P,n);
  return{G,U,run(unit,T){G.viewport(0,0,s.g.width,s.g.height);G.uniform2f(U('R'),s.g.width,s.g.height);G.uniform3f(U('C'),s.cx*s.q,(s.H-s.cy)*s.q,unit*s.q);G.uniform1f(U('T'),T);G.drawArrays(G.TRIANGLES,0,3)}}}

// ---------- Physique : le trou noir. Les cartes de l'élève, placées par la courbe d'oubli FSRS ----------
worlds.nuit=()=>{const CAM=26,INC=.17,F=2.2,SHOWN=14;
let cards=[],add=0,sel=null,spin=0;
const keep=c=>Math.pow(1+(Math.pow(.9,-1/data.declin)-1)*(c.jours+add)/c.stabilite,-data.declin),orbit=c=>8.6+6.2*clamp((keep(c)-.55)/.45,0,1);
const worst=()=>cards.reduce((a,b)=>keep(a)<=keep(b)?a:b);
const days=n=>n?`pendant ${nb(n,'jour','jours')}`:'aujourd’hui';
function show(){$('jt').textContent=days(add);$('np').hidden=$('sauver').hidden=!cards.length;$('neuves').hidden=!data.nouvelles;
  $('neuves').className=cards.length?'':'p';
  $('nt').textContent=data.etat==='attente'?'Tes cartes arrivent…':data.etat==='sans'?'Tes cartes de révision tourneront ici dès que ton parcours sera validé.':data.etat==='erreur'?'Tes cartes n’ont pas pu être lues. Vérifie ta connexion, puis rouvre cette page.'
    :cards.length?'Chaque carte que tu as apprise tourne autour d’un trou noir. Plus tu attends, plus elle tombe. Révise-la, et elle repart loin.'
    :data.nouvelles?'Aucune carte en orbite pour l’instant. Apprends-en une, et elle se mettra à tourner ici. Si tu l’oublies, elle tombera.':'Aucune carte en orbite pour l’instant. Les cartes de ton niveau arriveront ici.';
  if(!cards.length)return;const c=sel||(sel=worst()),b=document.createElement('b'),d=document.createElement('div');
  b.textContent=`${c.subject||'Carte'}. Souvenir estimé : ${Math.round(keep(c)*100)} %`;write(d,c.title);$('carte').replaceChildren(b,d)}
$('sauver').onclick=()=>sel&&say('reviser',{id:sel.item_id});$('neuves').onclick=()=>say('neuves');
$('jours').oninput=e=>{add=+e.target.value;sel=cards.length?worst():null;show()};
listen.push(()=>{const old=new Map(cards.map(c=>[c.item_id,c]));add=0;$('jours').value=0;
  cards=data.cartes.slice(0,SHOWN).map((c,i)=>{const o=old.get(c.item_id);return{...c,a:o?o.a:i*2.4+.6,R:o?o.R:0,s:[0,0,0]}});cards.forEach(c=>{if(!c.R)c.R=calm?orbit(c):17});sel=null;show()});
const si=Math.sin(INC),ci=Math.cos(INC);let P;
const unit=s=>Math.min(s.wide?s.W*.62:s.W*.98,s.H*1.25)*(s.wide?.5:.58)*F;
const proj=(s,x,z)=>{const dy=-CAM*si,dz=z-CAM*ci,f=-(dy*si+dz*ci),k=unit(s)/f;return[s.cx+x*k,s.cy-(dy*ci-dz*si)*k,f]};
const sc=scene('nuit',(s,t,dt)=>{if(!calm)spin+=dt;P&&P.run(unit(s),calm?3:t);
  const x=s.x;x.clearRect(0,0,s.W,s.H);
  const L=cards.map(c=>{c.R=mix(c.R,orbit(c),1-Math.exp(-dt*2.2));c.a+=calm?0:dt*5.5/Math.pow(c.R,1.5);c.X=Math.min(c.R,(s.W-s.cx-40)/unit(s)*Math.sqrt(655-c.R*c.R*.97));const X=Math.cos(c.a)*c.X,Z=Math.sin(c.a)*c.R,p=proj(s,X,Z);return{c,p,Z,X}}).sort((a,b)=>b.p[2]-a.p[2]);
  for(const {c,p,Z,X} of L){const hid=(Z<0&&Math.abs(X)<4.6?clamp((Math.abs(X)-2.6)/1.6,0,1):1)*(s.wide?clamp((p[0]-s.W*.05-440)/90,0,1):1),k=clamp(26/p[2],.6,2)*(s.wide?1.15:.9),w=34*k,h=24*k,near=1-clamp((c.R-8.6)/4.4,0,1);c.s=[p[0],p[1],w];
    // Traînée : la trajectoire récente de la carte.
    x.lineCap='round';for(let i=1;i<14;i++){const a=c.a-i*.045,b=a-.05,A=proj(s,Math.cos(a)*c.X,Math.sin(a)*c.R),B=proj(s,Math.cos(b)*c.X,Math.sin(b)*c.R);x.strokeStyle=`rgba(255,${mix(225,130,near)|0},${mix(190,60,near)|0},${(1-i/14)*.4*hid})`;x.lineWidth=h*.5*(1-i/15);x.beginPath();x.moveTo(A[0],A[1]);x.lineTo(B[0],B[1]);x.stroke()}
    x.globalAlpha=hid;x.save();x.translate(p[0],p[1]);x.rotate(Math.sin(c.a)*.16);x.fillStyle=near>.6?'#ff9a52':'#fff3e6';x.beginPath();x.roundRect(-w/2,-h/2,w,h,4*k);x.fill();x.fillStyle=near>.6?'#4a1500':'#8a6a52';x.fillRect(-w*.32,-h*.2,w*.5,2*k);x.fillRect(-w*.32,h*.08,w*.64,2*k);
    if(c===sel){x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.roundRect(-w/2-5,-h/2-5,w+10,h+10,8*k);x.stroke()}x.restore();
    x.fillStyle='#fff3e6';x.font='600 14px Figtree,sans-serif';x.textAlign='center';const lab=(c.subject||'').split(' et ')[0],lw=x.measureText(lab).width/2+8;x.fillText(lab,clamp(p[0],lw,s.W-lw),p[1]+h/2+18);x.globalAlpha=1}},
s=>{s.heavy=true;P=gl(s,`
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return ns(p)*.55+ns(p*2.1)*.28+ns(p*4.3)*.17;}
vec4 disc(vec3 q,vec3 v){float r=length(q.xz);if(r<2.7||r>8.6)return vec4(0);float a=atan(q.z,q.x),n=0.;
 for(int k=0;k<2;k++){float ph=fract(T/26.+float(k)*.5),b=a+ph*26.*1.1*pow(r,-1.5);n+=(1.-abs(2.*ph-1.))*fb(vec3(r*3.2,cos(b)*2.6,sin(b)*2.6));}
 float e=smoothstep(2.7,3.3,r)*(1.-smoothstep(4.6,8.6,r)),d=e*smoothstep(.22,.85,n+.12);
 vec3 tv=normalize(vec3(-q.z,0,q.x));float be=.62/sqrt(r),dp=pow(sqrt(1.-be*be)/(1.+be*dot(tv,normalize(v))),3.);
 float tt=clamp((6.2-r)/3.4,0.,1.);vec3 c=mix(vec3(.75,.1,.03),mix(vec3(1.,.42,.12),vec3(1.,.9,.74),tt*tt),smoothstep(0.,.45,tt));
 return vec4(c*dp*(.55+2.6*tt)*(n*1.5),clamp(d*1.5,0.,1.));}
vec3 sky(vec3 d){vec3 c=vec3(.012,.012,.02)+vec3(.05,.02,.035)*pow(fb(d*3.+4.),2.5);vec3 p=d*95.,i=floor(p);float h=h1(i+7.);if(h>.985){vec3 f=fract(p)-.5;c+=smoothstep(.32,.0,length(f))*(h-.985)*70.*mix(vec3(1.,.8,.65),vec3(.75,.85,1.),h1(i+3.));}return c;}
void main(){vec2 u=(gl_FragCoord.xy-C.xy)/C.z;float si=sin(${INC}),ci=cos(${INC});vec3 ro=vec3(0,${CAM}.*si,${CAM}.*ci),f=vec3(0,-si,-ci),up=vec3(0,ci,-si);vec3 v=normalize(f+u.x*vec3(1,0,0)+u.y*up),p=ro;
 float b=dot(-p,v),m2=dot(p,p)-b*b;vec3 col=vec3(0);float tr=1.;
 if(m2<150.){p+=v*max(0.,b-sqrt(150.-m2));vec3 hh=cross(p,v);float h2=dot(hh,hh);bool in_=false;
  for(int i=0;i<150;i++){float r=length(p);if(r<1.02){in_=true;break;}if(r>12.6&&dot(p,v)>0.)break;float s=clamp(r*.1,.05,.9);v+=-1.5*h2*p/pow(r,5.)*s;vec3 q=p+v*s;
   if(p.y*q.y<0.){vec4 d=disc(mix(p,q,p.y/(p.y-q.y)),v);col+=d.rgb*d.a*tr;tr*=1.-d.a*.85;}p=q;}
  if(in_)tr=0.;}
 col+=sky(normalize(v))*tr;col=1.-exp(-col*1.25);O=vec4(pow(col,vec3(.88)),1);}`)});
sc.o.onclick=e=>{const b=sc.o.getBoundingClientRect(),X=e.clientX-b.left,Y=e.clientY-b.top;let m=48,h=null;for(const c of cards){const d=Math.hypot(c.s[0]-X,c.s[1]-Y);if(d<m){m=d;h=c}}if(h){sel=h;show()}}};

// ---------- Maths : la fractale ----------
worlds.infini=()=>{const CX=-.743643887037151,CY=.13182590420533,NM=2400;let P,ch=0,z=0,list=[],top=12,own=0,STEP=2.6;
const size=[[.4,'un cahier'],[1.7,'un élève'],[12,'une salle de classe'],[330,'la tour Eiffel'],[8849,'l’Everest'],[6.6e6,'le Nil, d’un bout à l’autre'],[1.2742e7,'la Terre'],[3.844e8,'le chemin de la Terre à la Lune'],[1e99,'']];
const set=n=>{ch=clamp(n,0,top);$('chap').value=ch;const c=list[ch-1],Z=Math.pow(2,ch*STEP),w=.3*Z;
  $('ct').textContent=ch?`Palier ${ch} sur ${top}${c?` : ${c.nom}`:''}`:'Tout en haut';$('zt').textContent='× '+Math.round(Z).toLocaleString('fr-FR');
  let i=size.findIndex(([m])=>m>w);$('zc').textContent=(ch?`À cette taille, la figure entière serait plus grande que ${size[Math.max(0,i-1)][1]}.`:'La figure entière tient dans un cahier.')+(c?c.reussis>0?` Palier ouvert : ${nb(c.reussis,'exercice réussi','exercices réussis')}.`:' Ce palier n’est pas encore à toi.':'');
  $('ouvrir').hidden=!c;$('plus').disabled=ch===top;$('haut').disabled=!ch};
$('ouvrir').onclick=()=>say('chapitre',{i:list[ch-1].i});
$('chap').oninput=e=>set(+e.target.value);$('plus').onclick=()=>set(ch+1);$('haut').onclick=()=>set(ch-1);
scene('infini',(s,t,dt)=>{if(!P)return;const goal=ch*STEP,old=z;z=calm?goal:Math.abs(goal-z)<.002?goal:z+clamp(goal-z,-dt*9,dt*9)*Math.min(1,.25+Math.abs(goal-z)*.4);
  if(z===old&&!s.dirty&&s.q>.6)return;sharp(s,z!==old);s.dirty=false;const G=P.G,k=clamp(z/3,0,1),e=k*k*(3-2*k);
  G.uniform1f(P.U('px'),2.5/Math.pow(2,z));G.uniform2f(P.U('off'),mix(-.62-CX,0,e)/1,mix(-CY,0,e));G.uniform1i(P.U('N'),Math.min(NM-2,260+z*62|0));P.run(Math.min(s.wide?s.W*.6:s.W,s.H)*.9,0)},
s=>{P=gl(s,`uniform float px;uniform vec2 off;uniform int N;uniform sampler2D B;
vec2 m(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
vec3 pal(float t){return mix(mix(vec3(.02,.17,.2),vec3(.1,.5,.5),smoothstep(0.,.35,t)),mix(vec3(1.,.95,.82),vec3(.96,.45,.33),smoothstep(.62,1.,t)),smoothstep(.25,.65,t));}
void main(){vec2 dc=off+(gl_FragCoord.xy-C.xy)/C.z*px,d=vec2(0),z=vec2(0),e=vec2(0);int n=0,i=0;bool esc=false;
 for(i=0;i<N;i++){vec2 Z=texelFetch(B,ivec2(n,0),0).xy;e=2.*m(z,e)+vec2(px,0);d=m(2.*Z+d,d)+dc;n++;vec2 Y=texelFetch(B,ivec2(n,0),0).xy;z=Y+d;float q=dot(z,z);if(q>400.){esc=true;break;}if(q<dot(d,d)||n>=${NM-1}){d=z;n=0;}}
 if(!esc){O=vec4(.012,.11,.125,1);return;}
 float q=dot(z,z),mu=float(i)+1.-log2(log2(q)*.5),dist=sqrt(q/max(dot(e,e),1e-30))*log(q);
 vec2 w=normalize(m(z,vec2(e.x,-e.y)));float li=clamp(dot(w,vec2(-.6,.8))*.55+.62,0.,1.5);
 float t=.5-.5*cos(6.2832*(log(mu+6.)*.95+.08));vec3 c=pal(t)*(.5+.72*li);c*=mix(.35,1.,smoothstep(0.,.006,dist));c+=vec3(1.,.93,.8)*pow(max(li-.95,0.)*4.,3.)*.25;O=vec4(c,1);}`);
 if(!P)return;const G=P.G,b=new Float32Array(NM*2);let x=0,y=0;for(let i=0;i<NM;i++){b[i*2]=x;b[i*2+1]=y;const X=x*x-y*y+CX;y=2*x*y+CY;x=X;if(x*x+y*y>1e6){x=y=0}}
 G.bindTexture(G.TEXTURE_2D,G.createTexture());G.texImage2D(G.TEXTURE_2D,0,G.RG32F,NM,1,0,G.RG,G.FLOAT,b);G.texParameteri(G.TEXTURE_2D,G.TEXTURE_MIN_FILTER,G.NEAREST);G.texParameteri(G.TEXTURE_2D,G.TEXTURE_MAG_FILTER,G.NEAREST)});
listen.push(()=>{list=data.chapitres.filter(c=>c.maths&&c.total>0);top=list.length||12;STEP=Math.min(2.6,31.2/top);own=list.filter(c=>c.reussis>0).length;list.sort((a,b)=>(b.reussis>0)-(a.reussis>0));$('chap').max=top;
  $('it').textContent=list.length?(own?`Chaque chapitre de maths où tu réussis un exercice te fait descendre plus bas. Tu en as ouvert ${own} sur ${top}.`:'Réussis un exercice dans un chapitre de maths, et tu descendras d’un palier. En attendant, va voir ce qui t’attend.'):'Descends, et regarde : plus on s’approche, plus il y en a.';set(own)})};

// ---------- Littérature : la bibliothèque ----------
worlds.livres=()=>{const PER=24,MAX=48,lit=new Float32Array(MAX);let floors=[],f=0,y=0,P,read=new Set(),lights=true;
const when=a=>a<0?`${-a} av. J.-C.`:`${a}`;
const glow=()=>{lit.fill(0);floors.forEach((w,i)=>{const n=w.filter(o=>read.has(o.id)).length;if(n&&i<MAX)lit[i]=.03+.2*n/w.length});lights=true};
function set(n,keep){f=clamp(n,0,Math.max(0,floors.length-1));const w=floors[f]||[];if(!w.length){$('an').textContent='';return}
  const a=when(w[0].annee),b=when(w[w.length-1].annee);$('an').textContent=a===b?a:`${b} à ${a}`;$('an').style.fontSize=($('an').textContent.length>16?32:40)+'px';
  $('etage').value=f;$('et').textContent=`Étage ${f+1} sur ${floors.length}`;$('bas').disabled=f===floors.length-1;$('mont').disabled=!f;
  $('lt').textContent=read.size?`${nb(read.size,'livre lu allume','livres lus allument')} déjà tes rayons.`:'Marque un livre que tu as lu : il s’allume ici et reste allumé.';
  const top=$('rayon').scrollTop;$('rayon').replaceChildren(...w.map(o=>{const li=document.createElement('li'),b=document.createElement('button'),t=document.createElement('b'),l=document.createElement('button');
    t.textContent=o.titre;b.append(t,document.createElement('br'),`${o.auteur}, ${when(o.annee)}`);b.onclick=()=>say('oeuvre',{id:o.id});
    const on=read.has(o.id);l.className='lu';l.textContent=on?'Lu':'Je l’ai lu';l.setAttribute('aria-pressed',on);l.setAttribute('aria-label',`${o.titre} : ${on?'lu':'marquer comme lu'}`);
    l.onclick=()=>{on?read.delete(o.id):read.add(o.id);glow();set(f,true);say('lu',{ids:[...read]})};li.append(b,l);return li}));$('rayon').scrollTop=keep?top:0}
$('bas').onclick=()=>set(f+1);$('mont').onclick=()=>set(f-1);$('etage').oninput=e=>set(+e.target.value);
listen.push(()=>{if(floors.length||!data.oeuvres.length)return;read=new Set(data.lus);const all=data.oeuvres.slice().sort((a,b)=>b.annee-a.annee),per=Math.max(PER,Math.ceil(all.length/MAX));for(let i=0;i<all.length;i+=per)floors.push(all.slice(i,i+per));$('etage').max=floors.length-1;glow();set(0)});
scene('livres',(s,t,dt)=>{if(!P)return;const old=y;y=calm||Math.abs(f-y)<.003?f:mix(y,f,1-Math.exp(-dt*2.4));if(y===old&&!s.dirty&&!lights&&s.q>.6)return;lights=false;P.G.uniform1fv(P.U('L'),lit);sharp(s,y!==old);s.dirty=false;P.G.uniform1f(P.U('Y'),y);P.run(Math.min(s.wide?s.W*.7:s.W*1.15,s.H)*.78,1+y*2.3)},
s=>{P=gl(s,`uniform float Y;uniform float L[48];const float A=4.,H=3.;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 loc(vec3 p){float a=atan(p.z,p.x),k=floor(a/1.0472+.5);float c=cos(k*1.0472),s=sin(k*1.0472);return vec3(c*p.x+s*p.z,-s*p.x+c*p.z,k);}
vec2 map(vec3 p){vec3 l=loc(p);float n=l.x,u=l.y,yl=mod(p.y+H*.5,H)-H*.5,yr=mod(p.y,H);
 vec2 r=vec2(A-n,1.);float d=max(abs(yl)-.09,2.72-n);d=min(d,max(abs(yl-.02)-.13,abs(n-2.74)-.05));if(d<r.x)r=vec2(d,2.);
 d=length(vec2(n-2.76,yl-.92))-.045;d=min(d,length(vec2(n-2.76,yl-.26))-.022);float um=mod(u+.11,.22)-.11;d=min(d,max(length(vec2(n-2.76,um))-.014-.016*exp(-40.*(yl-.58)*(yl-.58)),max(-yl,yl-.92)));if(d<r.x)r=vec2(d,3.);
 d=max(abs(abs(u)-2.22)-.13,abs(n-3.9)-.2);if(d<r.x)r=vec2(d,2.);
 d=length(vec3(n-3.25,yr-2.35,u))-.15;if(d<r.x)r=vec2(d,4.);d=max(length(vec2(n-3.25,u))-.012,2.4-yr);if(d<r.x)r=vec2(d,3.);return r;}
vec3 shelf(vec3 p,float t,out float gl){vec3 l=loc(p);float u=l.y,yr=mod(p.y,H)-.12,st=floor(p.y/H),side=mod(l.z+6.,6.);gl=0.;vec3 wood=vec3(.24,.115,.05);float sh=.455,row=floor(yr/sh),fy=fract(yr/sh);if(row>5.)return wood;
 if(fy<.07||abs(mod(u+.74,1.48)-.74)>.705)return wood*1.35;
 float o=h2(vec2(row+st*7.,side)),x=u/.092+o*9.,c=floor(x),fx=fract(x);vec2 id=vec2(c+side*57.,row+st*13.);float h=h2(id),g=h2(id+5.),top=.62+.3*g;
 if(fy>top)return wood*.28;vec3 k=h<.24?vec3(.48,.1,.07):h<.42?vec3(.09,.2,.22):h<.58?vec3(.62,.4,.16):h<.74?vec3(.15,.21,.12):h<.88?vec3(.7,.58,.4):vec3(.2,.1,.22);k*=.75+.5*g;
 k*=.35+.8*sqrt(max(0.,1.-pow(2.*fx-1.,2.)));if(g>.45&&(abs(fy-.2)<.016||abs(fy-top+.1)<.016))k=mix(k,vec3(.95,.72,.32),.8);
 if(h2(id+9.)>1.-L[clamp(int(-st)-1,0,47)]){gl=1.;k=vec3(1.,.8,.42)*(.6+.5*sqrt(max(0.,1.-pow(2.*fx-1.,2.))));}
 return mix(k,vec3(.3,.18,.1),smoothstep(12.,30.,t));}
void main(){vec2 q=(gl_FragCoord.xy-C.xy)/C.z;float sw=sin(T*.11)*.16;vec3 ro=vec3(sin(sw)*1.1,-Y*H+1.75,2.1),f=normalize(vec3(-sin(sw)*.35,-.82,-1.)),rt=normalize(cross(f,vec3(0,1,0))),up=cross(rt,f),v=normalize(f*.95+q.x*rt+q.y*up);
 float t=0.;vec2 m;for(int i=0;i<190;i++){m=map(ro+v*t);if(m.x<.0012*t+.0008||t>90.)break;t+=m.x*.66;}
 vec3 fog=mix(vec3(.955,.885,.74),vec3(1.,.95,.84),clamp(-v.y,0.,1.)),c=fog;
 if(t<90.){vec3 p=ro+v*t;vec2 e=vec2(.004,0);float m0=map(p).x;vec3 n=normalize(vec3(map(p+e.xyy).x,map(p+e.yxy).x,map(p+e.yyx).x)-m0);float gw=0.;
  vec3 a=m.y<1.5?shelf(p,t,gw):m.y<2.5?vec3(.36,.18,.08):vec3(.78,.52,.2);
  if(m.y>3.5)c=vec3(1.5,1.25,.85);else{vec3 l=loc(p);float k=l.z*1.0472;vec3 ln=vec3(cos(k)*3.25,0,sin(k)*3.25);float yr=mod(p.y,H);vec3 L=vec3(ln.x-p.x,2.35-yr,ln.z-p.z);float d2=dot(L,L);vec3 ld=normalize(L);float df=max(dot(n,ld),0.)*.85+.15;
   vec3 nd=normalize(vec3(-p.x,-.9,-p.z));c=a*(vec3(1.,.74,.42)*df*4.2/(1.+d2*.9)+vec3(1.,.9,.72)*(.42+.4*max(dot(n,-nd)*-1.,0.)));if(m.y>2.5)c+=vec3(1.,.85,.5)*pow(max(dot(reflect(v,n),ld),0.),18.)*.6;c+=gw*vec3(1.,.66,.25)*.75;}
  c=mix(c,fog,1.-exp(-pow(t*.062,1.7)));}
 float gl2=0.;c=pow(c/(1.+.22*c),vec3(.82));O=vec4(c,1);}`)})};

// ---------- Informatique : le réseau ----------
worlds.verre=()=>{const N=[2,7,6,1],DATA={Cercle:()=>{const r=Math.random()<.5,d=r?Math.random()*.38:.62+Math.random()*.3,a=Math.random()*TAU;return[Math.cos(a)*d,Math.sin(a)*d,r?1:-1]},Damier:()=>{let x=Math.random()*1.8-.9,y=Math.random()*1.8-.9;x+=Math.sign(x)*.06;y+=Math.sign(y)*.06;return[x,y,x*y>0?1:-1]},Croissants:()=>{const u=Math.random()<.5,a=Math.random()*Math.PI,j=()=>(Math.random()-.5)*.14;return u?[Math.cos(a)*.6-.28+j(),Math.sin(a)*.6-.18+j(),1]:[.28-Math.cos(a)*.6+j(),.18-Math.sin(a)*.6+j(),-1]}};
let W,M,V,step,pts=[],col=1,form='Cercle',ep=0,acc=0,tick=0;
const reset=()=>{W=[];M=[];V=[];step=0;ep=0;for(let l=1;l<N.length;l++){const n=(N[l-1]+1)*N[l];W.push(Float64Array.from({length:n},()=>(Math.random()*2-1)*.9));M.push(new Float64Array(n));V.push(new Float64Array(n))}};
const A=N.map(n=>new Float64Array(n));
const fwd=(x,y)=>{A[0][0]=x;A[0][1]=y;for(let l=1;l<N.length;l++){const p=N[l-1],w=W[l-1];for(let j=0;j<N[l];j++){let s=w[j*(p+1)+p];for(let i=0;i<p;i++)s+=w[j*(p+1)+i]*A[l-1][i];A[l][j]=Math.tanh(s)}}return A[3][0]};
function train(){const G=W.map(w=>new Float64Array(w.length));let ok=0;for(const [x,y,c] of pts){const o=fwd(x,y);if(o*c>0)ok++;let d=[(o-c)*(1-o*o)+(o-c)*.1];for(let l=N.length-1;l>0;l--){const p=N[l-1],w=W[l-1],g=G[l-1],e=new Array(p).fill(0);for(let j=0;j<N[l];j++){for(let i=0;i<p;i++){g[j*(p+1)+i]+=d[j]*A[l-1][i];e[i]+=d[j]*w[j*(p+1)+i]}g[j*(p+1)+p]+=d[j]}d=e.map((v,i)=>v*(1-A[l-1][i]**2))}}
  step++;ep++;acc=ok/pts.length;const a=.02*Math.sqrt(1-Math.pow(.999,step))/(1-Math.pow(.9,step));W.forEach((w,l)=>{for(let i=0;i<w.length;i++){const g=G[l][i]/pts.length;M[l][i]=.9*M[l][i]+.1*g;V[l][i]=.999*V[l][i]+.001*g*g;w[i]-=a*M[l][i]/(Math.sqrt(V[l][i])+1e-8)}})}
const Y=[255,225,77],K=[255,62,140],small=26,bigN=64;
const maps=N.map((n,l)=>Array.from({length:n},()=>{const c=document.createElement('canvas');c.width=c.height=l===3?bigN:small;return c}));
const paint=(d,i,v)=>{const a=Math.abs(v),c=v>0?Y:K,e=Math.min(1,a*1.05);for(let k=0;k<3;k++)d[i*4+k]=mix(250,c[k],e);d[i*4+3]=255};
function heat(){const im=maps.map((L,l)=>L.map(c=>l===3?null:c.getContext('2d').createImageData(small,small)));for(let j=0;j<small;j++)for(let i=0;i<small;i++){fwd((i+.5)/small*2-1,1-(j+.5)/small*2);for(let l=0;l<3;l++)for(let n=0;n<N[l];n++)paint(im[l][n].data,j*small+i,A[l][n])}
  maps.forEach((L,l)=>L.forEach((c,n)=>l<3&&c.getContext('2d').putImageData(im[l][n],0,0)));const g=maps[3][0].getContext('2d'),I=g.createImageData(bigN,bigN);for(let j=0;j<bigN;j++)for(let i=0;i<bigN;i++)paint(I.data,j*bigN+i,fwd((i+.5)/bigN*2-1,1-(j+.5)/bigN*2));g.putImageData(I,0,0)}
const fill=f=>{form=f;pts=Array.from({length:150},DATA[f]);reset();document.querySelectorAll('#formes button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===f))};
$('formes').innerHTML=Object.keys(DATA).map(f=>`<button>${f}</button>`).join('');$('formes').onclick=e=>e.target.tagName==='BUTTON'&&fill(e.target.textContent);
$('coul').onclick=e=>{const c=e.target.dataset.c;if(!c)return;col=+c;$('coul').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===e.target))};$('oubli').onclick=reset;
let box;fill('Cercle');for(let i=0;i<(calm?900:25);i++)train();
const sc=scene('verre',(s,t)=>{if(!calm)for(let i=0;i<2;i++)train();if(tick++%5===0){heat();$('score').textContent=Math.round(acc*100)+' %';$('tours').textContent=ep.toLocaleString('fr-FR')}
  const x=s.x,wide=s.wide;x.clearRect(0,0,s.W,s.H);const B=wide?Math.min(s.W*.24,s.H*.5):Math.min(s.W*.58,s.H*.44);box=wide?[s.W*.96-B,s.H/2-B/2,B]:[s.W/2-B/2,s.H-B-18,B];
  const R=(l)=>l?(wide?clamp(s.H*.052,24,44):clamp(s.W*.056,16,28)):(wide?34:24);
  const pos=(l,i)=>{const n=N[l],k=i-(n-1)/2;if(l===3)return wide?[box[0],s.H/2]:[s.W/2,box[1]];return wide?[mix(s.W*.435,box[0]-70,l/2*.96),s.H/2+k*s.H*(l?.122:.2)]:[s.W/2+k*s.W*(l?.133:.26),mix(34,box[1]-46,l/2)]};
  for(let l=1;l<4;l++)for(let j=0;j<N[l];j++)for(let i=0;i<N[l-1];i++){const w=W[l-1][j*(N[l-1]+1)+i],a=pos(l-1,i),b=pos(l,j),m=Math.min(1,Math.abs(w)/1.8);x.strokeStyle=w>0?`rgba(255,225,77,${.12+m*.8})`:`rgba(255,92,160,${.12+m*.8})`;x.lineWidth=.6+m*5;x.beginPath();x.moveTo(...a);wide?x.bezierCurveTo(mix(a[0],b[0],.5),a[1],mix(a[0],b[0],.5),b[1],...b):x.bezierCurveTo(a[0],mix(a[1],b[1],.5),b[0],mix(a[1],b[1],.5),...b);x.stroke()}
  for(let l=0;l<3;l++)for(let i=0;i<N[l];i++){const [X,Yy]=pos(l,i),r=R(l);x.fillStyle='rgba(8,4,90,.35)';x.beginPath();x.ellipse(X+r*.18,Yy+r*.28,r,r,0,0,TAU);x.fill();x.save();x.beginPath();x.arc(X,Yy,r,0,TAU);x.clip();x.imageSmoothingEnabled=true;x.drawImage(maps[l][i],X-r,Yy-r,r*2,r*2);
    let g=x.createRadialGradient(X-r*.25,Yy-r*.3,r*.2,X,Yy,r);g.addColorStop(0,'rgba(255,255,255,.25)');g.addColorStop(.62,'rgba(255,255,255,0)');g.addColorStop(.9,'rgba(20,10,120,.38)');g.addColorStop(1,'rgba(255,255,255,.75)');x.fillStyle=g;x.fillRect(X-r,Yy-r,r*2,r*2);x.fillStyle='rgba(255,255,255,.9)';x.beginPath();x.ellipse(X-r*.34,Yy-r*.5,r*.3,r*.15,-.5,0,TAU);x.fill();x.restore()}
  const [bx,by,b]=box;x.fillStyle='rgba(8,4,90,.4)';x.beginPath();x.roundRect(bx+8,by+12,b,b,18);x.fill();x.save();x.beginPath();x.roundRect(bx,by,b,b,18);x.clip();x.drawImage(maps[3][0],bx,by,b,b);for(const [px,py,c] of pts){x.beginPath();x.arc(bx+(px+1)/2*b,by+(1-py)/2*b,wide?5:3.6,0,TAU);x.fillStyle=c>0?'#f2b800':'#e3106b';x.fill();x.strokeStyle='#fff';x.lineWidth=1.3;x.stroke()}
  const g=x.createLinearGradient(bx,by,bx+b,by+b);g.addColorStop(0,'rgba(255,255,255,.5)');g.addColorStop(.28,'rgba(255,255,255,.06)');g.addColorStop(.3,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(bx,by,b,b);x.restore();x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=2;x.beginPath();x.roundRect(bx,by,b,b,18);x.stroke()});
sc.o.onclick=e=>{const r=sc.o.getBoundingClientRect(),X=(e.clientX-r.left-box[0])/box[2],Yy=(e.clientY-r.top-box[1])/box[2];if(X<0||X>1||Yy<0||Yy>1)return;for(let i=0;i<5;i++)pts.push([X*2-1+(i?Math.random()-.5:0)*.1,1-Yy*2+(i?Math.random()-.5:0)*.1,col]);if(calm)for(let i=0;i<400;i++)train()}};

// ---------- SVT : l'ADN ----------
worlds.adn=()=>{const C={A:['#ffd83d','#b07a00'],C:['#ffffff','#b9a6a0'],G:['#1fb7a6','#04584f'],T:['#3a49e8','#101a86']},PAIR={A:'T',T:'A',C:'G',G:'C'};let seq=['A'],sp={},mode='savoir',all=[],list=[],at=0,pos=0,hits=[];
const tint=c=>Array.from({length:6},(_,i)=>{const k=document.createElement('canvas');k.width=k.height=96;const y=k.getContext('2d');y.drawImage(c,0,0);y.globalCompositeOperation='source-atop';y.globalAlpha=(5-i)*.13;y.fillStyle='#ff7458';y.fillRect(0,0,96,96);return k});
const ball=(a,b)=>{const c=document.createElement('canvas');c.width=c.height=96;const x=c.getContext('2d'),g=x.createRadialGradient(36,30,3,48,48,47);g.addColorStop(0,'#fff');g.addColorStop(.16,a);g.addColorStop(.62,a);g.addColorStop(1,b);x.fillStyle=g;x.beginPath();x.arc(48,48,46,0,TAU);x.fill();return tint(c)};
for(const k in C)sp[k]=ball(...C[k]);const bone=ball('#ffe9dc','#b34a36'),sick=ball('#6b1a2c','#2b0710');
const set=()=>{const n=$('nom').value.trim()||'?',by=new TextEncoder();seq=[];$('code').replaceChildren(...[...n].map(ch=>{const s=document.createElement('span'),i=document.createElement('i');s.append(ch);for(const b of by.encode(ch))for(let k=6;k>=0;k-=2){const l='ACGT'[b>>k&3];seq.push(l);const e=document.createElement('em');e.textContent=l;e.style.background=C[l][0];e.style.color=l==='T'||l==='G'?'#fff':'#2b0710';i.append(e)}s.append(i);return s}))};
$('nom').oninput=set;set();
const LET='ATCG',short=c=>c.nom;
const say1=c=>c.etat==='juste'?'Barreau solide.':c.etat==='detendue'?c.cartes?`Mutation : ${nb(c.cartes,'carte à revoir','cartes à revoir')}.`:c.jours>=2?`Mutation : pas travaillé depuis ${c.jours} jours.`:'Mutation : un exercice réussi la répare.':'Pas encore posé. Un exercice réussi pose ce barreau.';
function pick(n){at=clamp(n,0,Math.max(0,list.length-1));const c=list[at];$('ad').hidden=!c;$('av').hidden=!!c||data.etat==='attente';if(data.etat==='erreur')$('av').textContent='Tes chapitres n’ont pas pu être lus. Vérifie ta connexion, puis rouvre cette page.';else if(data.etat==='ok')$('av').textContent='Les chapitres de ton niveau arriveront ici.';if(!c)return;
  const b=document.createElement('b'),t=document.createElement('strong'),d=document.createElement('div');b.textContent=c.matiere;t.textContent=short(c);d.textContent=say1(c);$('barreau').replaceChildren(b,t,d);
  $('travail').textContent=c.etat==='detendue'?'Réparer':c.etat==='juste'?'Ouvrir':'Poser ce barreau';$('avant').disabled=!at;$('apres').disabled=at===list.length-1}
function subject(){const m=$('mat').value;list=all.filter(c=>!m||c.matiere===m);const ok=list.filter(c=>c.etat==='juste').length,bad=list.filter(c=>c.etat==='detendue').length;
  $('bilan').textContent=`${nb(ok,'barreau solide','barreaux solides')} sur ${list.length}${bad?`, ${nb(bad,'mutation','mutations')} à réparer`:''}.`;
  let i=list.findIndex(c=>c.etat==='detendue');if(i<0)i=list.findIndex(c=>c.etat==='neuve');pick(Math.max(0,i));if(calm)pos=at}
$('mat').onchange=subject;$('avant').onclick=()=>pick(at-1);$('apres').onclick=()=>pick(at+1);$('travail').onclick=()=>list[at]&&say('chapitre',{i:list[at].i});
$('vue').onclick=e=>{const v=e.target.dataset.v;if(!v)return;mode=v;$('vue').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===e.target));$('vs').hidden=v!=='savoir';$('vn').hidden=v!=='nom'};
let named=false;listen.push(()=>{all=data.chapitres;if(data.prenom&&!named){named=true;$('nom').value=data.prenom.slice(0,12);set()}const was=$('mat').value,names=[...new Set(all.map(c=>c.matiere))];names.forEach((n,i)=>all.forEach(c=>{if(c.matiere===n)c.l=LET[i%4]}));
  $('mat').replaceChildren(...['',...names].map(n=>new Option(n||'Toutes les matières',n)));if(names.includes(was))$('mat').value=was;const c=list[at];subject();if(c){const i=list.findIndex(o=>o.i===c.i);if(i>=0)pick(i)}});
const sc=scene('adn',(s,t,dt)=>{const know=mode==='savoir';pos=calm||Math.abs(at-pos)<.002?at:mix(pos,at,1-Math.exp(-dt*3));hits=[];const x=s.x;x.clearRect(0,0,s.W,s.H);const n=26,R=s.wide?Math.min(s.W*.13,190):Math.min(s.W*.27,130),L=Math.hypot(s.W*(s.wide?.6:1),s.H)*1.12,tilt=s.wide?.42:.36,ct=Math.cos(tilt),st=Math.sin(tilt),rot=calm?.8:t*.32,items=[];
  const off=know?Math.floor(pos):0,fr=know?pos-off:0,O=off-((n-1)>>1);const P=(i0,sd,f)=>{const i=i0-fr,a=(know?i0+O:i0)*.5984+rot+(sd?2.5:0),u=Math.cos(a)*R*f,z=Math.sin(a)*R*f,y=(i/(n-1)-.5)*L,k=1+z/(R*5.2);return[s.cx+(u*ct-y*st)*k,s.cy+(u*st+y*ct)*k,z,k]};
  const mid=(a,b,m)=>a.map((v,i)=>mix(v,b[i],m));
  for(let i=-1;i<n+1;i++){const c=know?list[i+O]:null,state=know?c?c.etat:'vide':'juste',b=know?c?c.l:'A':seq[((i%seq.length)+seq.length)%seq.length],p=P(i,0,1),q=P(i,1,1),solid=state==='juste',cut=state==='detendue';if(c){const m=mid(p,q,.5);hits.push([m[0],m[1],i+O]);if(i+O===at)items.push([99,m,'!',Math.atan2(q[1]-p[1],q[0]-p[0]),Math.hypot(q[0]-p[0],q[1]-p[1])])}
    for(const [e,k,o] of [[p,b,q],[q,PAIR[b],p]]){if(solid||cut)for(let j=1;j<=(cut?2:3);j++){const m=mid(e,o,j*(cut?.115:.145));if(cut){m[1]+=(e===p?-1:1)*R*.05*j;if(!calm)m[0]+=Math.sin(t*2.2+i)*R*.015*j}items.push([m[2],m,cut?sick:sp[k],R*(cut?.135:.17)])}else if(state==='neuve')for(let j=1;j<=3;j++){const m=mid(e,o,j*.14);items.push([m[2],m,bone,R*.05])}items.push([e[2],e,bone,R*.225])}
    for(const sd of [0,1])for(let j=1;j<4;j++){const m=P(i+j/4,sd,1);items.push([m[2],m,bone,R*.16])}
    if(!solid)continue;const m=mid(p,q,.29),w=mid(q,p,.29);items.push([m[2]+R*.12,m,b],[w[2]+R*.12,w,PAIR[b]])}
  items.sort((a,b)=>a[0]-b[0]);x.textAlign='center';x.textBaseline='middle';
  for(const [z,p,im,r,o4] of items){const d=clamp((z/R+1)/2,0,1);if(im==='!'){x.save();x.translate(p[0],p[1]);x.rotate(r);const w=o4+R*.62,h=R*.5;x.strokeStyle='#2b0710';x.lineWidth=3;x.beginPath();x.roundRect(-w/2,-h/2,w,h,h/2);x.stroke();x.restore();continue}if(typeof im==='string'){if(z<0)continue;x.globalAlpha=clamp(z/R*3,0,1);x.fillStyle=im==='A'||im==='C'?'#2b0710':'#fff';x.font=`700 ${R*.17*p[3]|0}px Figtree,sans-serif`;x.fillText(im,p[0],p[1]);x.globalAlpha=1;continue}
    const q=r*p[3];x.drawImage(im[Math.round(Math.min(1,d*1.5)*5)],p[0]-q,p[1]-q,q*2,q*2)}x.globalAlpha=1;x.textBaseline='alphabetic'});
sc.o.onclick=e=>{if(mode!=='savoir')return;const b=sc.o.getBoundingClientRect(),X=e.clientX-b.left,Y=e.clientY-b.top;let m=60,h=-1;for(const [a,c,i] of hits){const d=Math.hypot(a-X,c-Y);if(d<m){m=d;h=i}}if(h>=0)pick(h)}};

// ---------- Histoire-Géo : le globe ----------
worlds.instant=()=>{const bin=atob('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAfwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPj/z////3EAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/++f///w8AAPADgAEAAOADAAAAAAAAAAAAAAAg3N4f/v///wcAAB8AAAAAAAA4AAAAAAAAAAAAAAADAOAH/P///wcAAA4AAAAAAAAwAAAAAAAAAAAAAAC8cQwBAP///wcAAAAAAIAHAMD/DwDwAAAAAAAAAOAAAAAAAPz//wMAAAAAAGAAAPz/AQAAAAAAAAAAAOBdc/MDAPj//wEAAAAAABjAwP///z9gAAAAA4AAAED8A/P/AOAfAP7//////zjg/v///z//HwAAAPj/A0/8X4PwB/D//wAAAOA/AADh/v///////wM+/AEAAADwPGF++B8A8P///wMAnBMgAgAAAAAAAAAAyA8AAAAAAAB+gA8A/v///wEAOAAAAQAAAAAAAAAA5wEAAAAAAEAP2B/g/4H//8CBBwAAAAAAAAAAAAAAAOD//////88GH8AfAAwAwJ////////////////9/APz//////wNxDIAPAAAA8M///////////////98/APzf/////wHwAwAGAAAA+M///////////////+ADAPAB+P///wHwMwAAAAAA8A//////////////ZBgAAIACgP///wPgfwAAAAAQAAf///////////8fAA4AACAAAP///z/gfwAAAAAwYMf///////////8PAB8AAAQAAP7////5/wMAAABoQOj///////////8DAA8AAAAAgPz////5/wcAAADs+P////////////9/AAcAAAAAAPj////7/wMAAADg+f////////////9/AAEAAAAAAPj/////zwAAAAAw/v////////////+/AAAAAAAAAPD/////Gw4AAACg//////////////8fAAAAAAAAAOD/////HxAAAADA//////////////8fAAAAAAAAAOD//////wAAAACA//9P/vj///////8PAAAAAAAAAOD/////EwAAAACA//wHfPz////////HAAAAAAAAAOD/////AQAAAAD8g/EH8Pj////////gAAAAAAAAAOD/////AAAAAAD8Aebn+fH//////z8AAAAAAAAAAOD///9/AAAAAAD8AGT8//H//////xpgAAAAAAAAAMD///8/AAAAAAD8AMT8//H/////fzggAAAAAAAAAID///8fAAAAAABwdAD8/////////zE4AAAAAAAAAID///8fAAAAAACwfwBD/////////zA/AAAAAAAAAAD+//8PAAAAAAD4fwAA/////////wAHAAAAAAAAAAD8//8DAAAAAAD8/2OA/////////4EAAAAAAAAAAADo//8DAAAAAAD8/+///////////wEAAAAAAAAAAADo/wkCAAAAAAD+//////z//////wEAAAAAAAAAAADYfwACAAAAAID///8///n//////wEAAAAAAAAAAACgfwAWAAAAAMD///9//+H//////wAAAAAAAAAAAAAgfwAAAAAAAMD///9//jPg////fwAAAAAAAAAAAAAAfgAAAAAAAOD//////H/A////PwEAAAAAAAAAAAAAfAAIAAAAAOD//////f/A/+f/BwAAAAAAAAAAAAAAfDBwAAAAAOD/////+X8A/sN/AAAAAAAAAAAAAAAA+DgAAwAAAOD/////+T8A/oB/AwAAAAAAAAAAAAAA4B8AAAAAAOD/////8x8AfoB/AAMAAAAAAAAAAAAAgPwAAAAAAOD/////8wcAPoD+AAEAAAAAAAAAAAAAAPgBAAAAAOD/////7wEAHAD+AQEAAAAAAAAAAAAAAMAAAAAAAOD/////PwAAHAD8AQQAAAAAAAAAAAAAAICAAgAAAMD/////HwMAGADgAAoAAAAAAAAAAAAAAADBfgAAAID//////wMAGABAAAAAAAAAAAAAAAAAAADy/wAAAID//////wEAIAAGAAwAAAAAAAAAAAAAAADw/wEAAAD//////wEAIAAIAAgAAAAAAAAAAAAAAADw/x8AAAD8+P///wAAAAAZYAAAAAAAAAAAAAAAAADg/z8AAAAAwP///wAAAAAbMAAAAAAAAAAAAAAAAADw/z8AAAAAwP//fwAAAAAWfAAAAAAAAAAAAAAAAAD4/38AAAAAwP//HwAAAAAcficAAAAAAAAAAAAAAAD8//8BAAAAwP//DwAAAAAYPiABAAAAAAAAAAAAAAD8//8DAAAAwP//BwAAAAA4vgEaAAAAAAAAAAAAAAD8//8/AAAAgP//BwAAAABwEBL+AAAAAAAAAAAAAAD8////AAAAAP//AwAAAABgAADwAQAAAAAAAAAAAAD8////AQAAAP//AwAAAADABADyAwEAAAAAAAAAAAD4////AQAAAP7/AwAAAAAAHADwBgQAAAAAAAAAAADw////AAAAAP7/BwAAAAAAAAQADAAAAAAAAAAAAADw//9/AAAAAP7/BwAAAAAAAAAAAAAAAAAAAAAAAADg//9/AAAAAP7/BwAAAAAAAICHAAAAAAAAAAAAAADg//8/AAAAAP//BwEAAAAAANDHAAAAAAAAAAAAAADA//8/AAAAAP//hwMAAAAAAPjHAQAAAAAAAAAAAAAA//8/AAAAAP//4QEAAAAAAPzfAQAAAAAAAAAAAAAA/v8/AAAAAP//4AEAAAAAAP7/AwAAAAAAAAAAAAAA/v8fAAAAAP5/wAAAAAAAgP//ByAAAAAAAAAAAAAA/v8fAAAAAP7/4AAAAAAA4P//D0AAAAAAAAAAAAAA/v8HAAAAAPz/4AAAAAAA8P//HwAAAAAAAAAAAAAA/v8AAAAAAPx/YAAAAAAA8P//PwAAAAAAAAAAAAAA/v8AAAAAAPw/AAAAAAAA8P//PwAAAAAAAAAAAAAA/v8AAAAAAPw/AAAAAAAA8P//PwAAAAAAAAAAAAAA/38AAAAAAPgfAAAAAAAA4P//PwAAAAAAAAAAAAAA/z8AAAAAAPAPAAAAAAAA4P//PwAAAAAAAAAAAAAA/x8AAAAAAPAHAAAAAAAA4B/+PwAAAAAAAAAAAAAA/w8AAAAAAPABAAAAAAAA4Af0HwAAAAAAAAAAAAAA/wMAAAAAAAAAAAAAAAAAAADwDwAIAAAAAAAAAACA/wMAAAAAAAAAAAAAAAAAAADgDwAQAAAAAAAAAACA/wEAAAAAAAAAAAAAAAAAAADAAgBwAAAAAAAAAACAfwAAAAAAAAAAAAAAAAAAAAAAAAAwAAAAAAAAAACAHwAAAAAAAAAAAAAAAAAAAAAABgAQAAAAAAAAAACAHwAAAAAAAAAAAAAAAAAAAAAABgAMAAAAAAAAAADADwAAAAAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAADABwAAAAAAAAAAAAAAAAAAAAAAAIADAAAAAAAAAADADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAgwEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAAAADwAAAR4Pv4HAAAAAAAAAAAAAAAACAAAAAAAAAAA4P8/4P//////BwAAAAAAAAAAAAAAPwAAAAAAAADg//8//P///////wMAAAAAAAAAAACAewAAAADI/v////8///////////8BAAAAAAAAABAAeAAAAID///////////////////8DAAAAAAAe4P//fwAAAMD//////////////////38AAADA////////BwAAAPz//////////////////x8AAEDz//////8/AAAA8P///////////////////x8AABj///////8PAIAH/////////////////////38AAADA//////8/gPAD4P///////////////////wcAAAD+////////P4Dx/////////////////////w8AAAD8//////////////////////////////////8AAPz/AQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'),pts=[];for(let j=0;j<120;j++){const la=(90-(j+.5)*1.5)*Math.PI/180;let acc=0;const c=Math.cos(la);for(let i=0;i<240;i++){acc+=c;if(acc<1)continue;acc-=1;const k=j*240+i;if(bin.charCodeAt(k>>3)>>(k&7)&1){const lo=(-180+(i+.5)*1.5)*Math.PI/180;pts.push([Math.cos(la)*Math.sin(lo),Math.sin(la),Math.cos(la)*Math.cos(lo)])}}}
const D={1325:[['Tanger','Ibn Battûta part pour son immense voyage',35.8,-5.8],['Tombouctou','Mansa Moussa rentre de La Mecque',16.8,-3],['Delhi','Muhammad bin Tughluq devient sultan',28.6,77.2],['Mexico','Fondation de Tenochtitlan, selon la tradition',19.4,-99.1]],1492:[['Grenade','Fin du dernier royaume musulman d’Espagne',37.2,-3.6],['Bahamas','Christophe Colomb touche l’Amérique',24,-74.5],['Gao','Mort de Sonni Ali Ber, empereur songhaï',16.3,0],['Nuremberg','Le plus ancien globe terrestre conservé',49.5,11.1]],1605:[['Madrid','Cervantès publie Don Quichotte',40.4,-3.7],['Londres','Le complot des Poudres échoue',51.5,-.1],['Agra','Mort de l’empereur moghol Akbar',27.2,78],['Edo','Tokugawa Hidetada devient shogun',35.7,139.7]],1804:[['Gonaïves','Haïti proclame son indépendance',19.4,-72.7],['Paris','Napoléon se fait sacrer empereur',48.9,2.3],['Gobir','Ousmane dan Fodio lance son mouvement',13.4,5.7],['Pays de Galles','La première locomotive à vapeur roule sur des rails',51.7,-3.4]],1885:[['Berlin','Les puissances d’Europe se partagent l’Afrique',52.5,13.4],['Paris','Pasteur sauve un enfant de la rage',48.9,2.3],['Khartoum','Les troupes du Mahdi prennent la ville',15.6,32.5],['Mannheim','Carl Benz construit sa première automobile',49.5,8.5]],1905:[['Berne','Einstein publie la relativité restreinte',46.9,7.4],['Paris','Séparation des Églises et de l’État',48.9,2.3],['Saint-Pétersbourg','Le Dimanche rouge',59.9,30.3],['Tsushima','La flotte japonaise bat la flotte russe',34.5,129.5]],1960:[['Abidjan','La Côte d’Ivoire est indépendante, le 7 août',5.3,-4],['Malibu','Le premier laser s’allume',34,-118.7],['Fosse des Mariannes','Deux hommes à plus de 10 900 m sous la mer',11.3,142.2],['Valdivia','Le plus fort séisme jamais mesuré',-39.8,-73.2]],1969:[['Cap Canaveral','Apollo 11 part pour la Lune',28.6,-80.6],['Los Angeles','Premier message de l’ancêtre d’Internet',34.1,-118.4],['Toulouse','Premier vol du Concorde',43.6,1.4],['Alger','Premier Festival culturel panafricain',36.8,3.1]],1989:[['Berlin','Le Mur tombe, le 9 novembre',52.5,13.4],['Genève','Tim Berners-Lee propose le futur Web',46.2,6.1],['Pékin','Les étudiants occupent la place Tian’anmen',39.9,116.4],['Pasadena','La sonde Voyager 2 survole Neptune',34.1,-118.1]],2022:[['San Francisco','ChatGPT est ouvert au public',37.8,-122.4],['Baltimore','Le télescope James-Webb montre ses premières images',39.3,-76.6],['Doha','L’Argentine gagne la Coupe du monde',25.3,51.5],['Manille','Une naissance fêtée ici : la Terre atteint 8 milliards d’humains',14.6,121]]};
let yr=1960,sel=0,lo=-.4,la=.3,tl=0,tp=.2,drag=null,idle=0;
const go=i=>{sel=i;const e=D[yr][i];tl=e[3]*Math.PI/180;tp=clamp(e[2]*Math.PI/180*.75,-.7,.7);while(tl-lo>Math.PI)lo+=TAU;while(lo-tl>Math.PI)lo-=TAU;idle=0;$('faits').innerHTML=D[yr].map((e,k)=>`<li><button aria-pressed="${k===i}"><b>${e[0]}.</b> ${e[1]}</button></li>`).join('')};
$('ans').innerHTML=Object.keys(D).map(y=>`<button>${y}</button>`).join('');const year=y=>{yr=y;$('ans').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.textContent==y));go(0)};
$('ans').onclick=e=>e.target.tagName==='BUTTON'&&year(+e.target.textContent);$('faits').onclick=e=>{const b=e.target.closest('button');if(b){const i=[...$('faits').querySelectorAll('button')].indexOf(b);go(i);$('faits').querySelectorAll('button')[i].focus()}};
const sc=scene('instant',(s,t,dt)=>{const x=s.x,R=Math.min(s.wide?s.W*.3:s.W*.46,s.H*.43),X0=s.cx+(s.wide?s.W*.03:0),Y0=s.cy;idle+=dt;if(!drag){if(calm){lo=tl;la=tp}else{lo=mix(lo,tl,1-Math.exp(-dt*2.6));la=mix(la,tp,1-Math.exp(-dt*2.6))}}
  x.clearRect(0,0,s.W,s.H);x.fillStyle='rgba(120,70,0,.22)';x.beginPath();x.ellipse(X0+R*.1,Y0+R*1.07,R*.72,R*.07,0,0,TAU);x.fill();
  let g=x.createRadialGradient(X0-R*.4,Y0-R*.45,R*.1,X0,Y0,R);g.addColorStop(0,'#fff4c4');g.addColorStop(.55,'#ffdf6e');g.addColorStop(1,'#f0a800');x.fillStyle=g;x.beginPath();x.arc(X0,Y0,R,0,TAU);x.fill();
  const cl=Math.cos(lo),sl=Math.sin(lo),cp=Math.cos(la),sp=Math.sin(la),pr=(p)=>{const a=p[0]*cl-p[2]*sl,c=p[0]*sl+p[2]*cl;return[a,p[1]*cp-c*sp,p[1]*sp+c*cp]};
  const u=R*.0135;x.fillStyle='#1b1408';for(const p of pts){const q=pr(p);if(q[2]<.02)continue;const r=u*(.35+.75*q[2]);x.globalAlpha=.35+.65*q[2];x.beginPath();x.arc(X0+q[0]*R,Y0-q[1]*R,r,0,TAU);x.fill()}x.globalAlpha=1;
  const E=D[yr].map((e,i)=>{const a=e[2]*Math.PI/180,o=e[3]*Math.PI/180,q=pr([Math.cos(a)*Math.sin(o),Math.sin(a),Math.cos(a)*Math.cos(o)]);return{e,i,q}}).sort((a,b)=>(a.i===sel)-(b.i===sel));
  x.textAlign='center';const used=[];for(const {e,i,q} of E.slice().reverse()){if(q[2]<.05)continue;const on=i===sel,X=X0+q[0]*R,Y=Y0-q[1]*R,h=on?R*.3:R*.15,a=Math.min(1,q[2]*4);x.globalAlpha=a;const tx=X+q[0]*h*.6;let ty=Y-h;x.font=`700 ${on?18:15}px Figtree,sans-serif`;const w=x.measureText(e[0]).width+20,H=on?34:28;while(used.some(b=>Math.abs(b[0]-tx)<(b[2]+w)/2+4&&Math.abs(b[1]-ty)<(b[3]+H)/2+3))ty-=8;used.push([tx,ty,w,H]);
    if(on&&!calm){const k=(t*.6)%1;x.strokeStyle=`rgba(212,35,27,${(1-k)*a})`;x.lineWidth=2;x.beginPath();x.ellipse(X,Y,6+k*24,(6+k*24)*(.4+.6*q[2]),0,0,TAU);x.stroke()}
    x.strokeStyle=on?'#d4231b':'#1b1408';x.lineWidth=on?3:2;x.beginPath();x.moveTo(X,Y);x.lineTo(tx,ty);x.stroke();x.fillStyle=on?'#d4231b':'#1b1408';x.beginPath();x.arc(X,Y,on?7:5,0,TAU);x.fill();x.beginPath();x.roundRect(clamp(tx-w/2,4,s.W-w-4),ty-H/2,w,H,6);x.fill();x.fillStyle='#fff';x.textBaseline='middle';x.fillText(e[0],clamp(tx,w/2+4,s.W-w/2-4),ty+1);x.textBaseline='alphabetic'}x.globalAlpha=1});
const c=sc.o;c.style.cursor='grab';c.onpointerdown=e=>{drag=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)};c.onpointermove=e=>{if(!drag)return;lo-=(e.clientX-drag[0])*.006;la=clamp(la+(e.clientY-drag[1])*.005,-1.2,1.2);tl=lo;tp=la;drag=[e.clientX,e.clientY]};c.onpointerup=c.onpointercancel=()=>{drag=null};year(1960)};

// ---------- Passage d'un monde à l'autre et échanges avec l'application ----------
const ids=['nuit','infini','livres','verre','adn','instant'],open=new Set();
function go(){const id=ids.includes(location.hash.slice(1))?location.hash.slice(1):'nuit';
  ids.forEach(i=>$(i).classList.toggle('on',i===id));const c=getComputedStyle($(id));document.querySelector('nav').style.setProperty('--i',c.getPropertyValue('--i'));document.documentElement.style.background=c.getPropertyValue('--g');
  document.querySelectorAll('nav a').forEach(a=>{const on=a.hash==='#'+id;on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');if(on)a.scrollIntoView({inline:'center',block:'nearest'})});
  scrollTo(0,0);if(!open.has(id)){open.add(id);const n=listen.length;worlds[id]();listen.slice(n).forEach(f=>f())}}
document.querySelector('nav').onclick=e=>{const a=e.target.closest('a');if(a){e.preventDefault();history.replaceState(null,'',a.hash);go()}};
addEventListener('hashchange',go);
addEventListener('message',e=>{if(e.source!==parent||e.origin!==location.origin||typeof e.data!=='string')return;let m;try{m=JSON.parse(e.data)}catch(_){return}if(m.type==='donnees'){data={...data,...m};listen.forEach(f=>f())}});
addEventListener('load',()=>{go();requestAnimationFrame(loop);say('pret')});
