// Seria „Afiș”: 15 clipuri de 20 de secunde. Povestea întâi, Fulger abia după trăsnet, numele la final.
// Timpii sunt în bătăi (bpm), ca tăieturile să cadă pe ritm. Prețul nu e scris în clip: e în descriere, ca să nu se învechească.
const N20=(bpm)=>20/(60/bpm);
const cutie=(z,html,css,b,o={})=>{const d=z.el(html,css);const r=o.rot||0;an(d,[{opacity:0,transform:`${o.de||"translateY(80px)"} rotate(${r-10}deg)`},{opacity:1,transform:`translate(0,0) rotate(${r+2}deg)`,offset:.6},{opacity:1,transform:`rotate(${r}deg)`}],z.a+b,o.cat||.36);if(o.son!==0)fx(o.son||"pop",z.a+b,o.vol??.7);return d};

const CLIPURI={

/* 1 · Mai e timp ------------------------------------------------------------------ */
timp:{fis:"01-mai-e-timp",tema:"verde",bpm:120,gen:"house",ton:0,f(){
  const zi=(a,b,nume,nr,zice,inn)=>sc(a,b,{bg:"c",in:inn},(z)=>{
    const p=z.el(`<div style="position:absolute;inset:0;background:var(--w);border-radius:34px;overflow:hidden"><div style="height:104px;background:var(--k);display:flex;align-items:center;justify-content:space-between;padding:0 96px">${[0,1].map(()=>`<i style="width:26px;height:26px;border-radius:50%;background:var(--c)"></i>`).join("")}</div><div class="tn" style="font-size:330px;font-weight:800;letter-spacing:-.07em;line-height:.98;text-align:center;margin-left:-22px;margin-top:12px">${nr}</div></div>`,"left:48px;top:104px;width:444px;height:452px;box-shadow:16px 18px 0 rgba(14,14,13,.9);border-radius:34px;transform-origin:50% 0");
    if(b<13)an(p,[{transform:"none"},{transform:"translate(60px,-40px) rotate(9deg)",offset:.35},{transform:"translate(520px,760px) rotate(46deg)"}],b-.55,.42,"cubic-bezier(.5,0,.8,.5)"),fx("hartie",b-.6,.8);
    tag(z,nume,{y:58,x:86,sz:42,rot:-3,at:.05,css:"padding:12px 30px 15px;letter-spacing:-.04em"});
    z.big(zice,{y:604,max:86,at:.6,pas:.4,w:476,x:32})});
  sc(0,4,{bg:"c",zoom:[1.02,1.06]},(z)=>{z.big("Mai e|timp.",{y:150,fit:"rand",max:215,gata:true,at:0,lh:.88});tag(z,"declarația, termen vineri",{y:86,gata:true,rot:-2,sz:25});
    z.semn("…","bottom:-60px;right:-10px")});
  zi(4,7,"MARȚI",16,"„Lasă, mâine.”","up");zi(7,10,"MIERCURI",17,"„Mâine, sigur.”","cut");zi(10,13,"JOI",18,"„Vineri, la prima oră.”","cut");
  sc(13,18,{bg:"k",in:"slam",zoom:[1,1.12]},(z)=>{tag(z,"VINERI",{y:96,at:0,rot:-3,sz:34});
    const c=z.el("16:58",`left:12px;top:178px;width:516px;text-align:center;font-size:178px;font-weight:800;letter-spacing:-.075em;line-height:1;color:var(--w)`,"tn");z.semn("!");
    cadru((t)=>{const k=(t-B(13))/BT;c.textContent=k<2.5?"16:58":"16:59";c.style.color=k>=2.5?"var(--c)":"var(--w)"});for(let i=0;i<10;i++)fx("tic",13+i*.5,.5+.05*i);zgudui(15.5,14);
    z.big("Declarația se|depune până la 17.",{y:400,max:56,at:.8,pas:.6,lh:1.04,son:"bum",vol:.5})});
  trasnet(18,20.5,"Luni, dacă îi ziceai lui…");
  sc(20.5,33,{bg:"k",zoom:[1,1.02]},(z)=>z.chat([{ora:"luni, 09:00",at:.1},{me:"amintește-mi joi la 10 de declarație",at:.6},{f:"Gata. Joi, la 10:00.",at:3.1,tip:1.4},{ora:"joi, 10:00",at:5.6},{not:"Declarația. Azi, nu mâine.",at:6},{me:"o fac acum",at:9}]));
  fin(33,"Tu zici|„mâine”.|El zice „azi”.");
}},

/* 2 · Mailul nervos ----------------------------------------------------------------- */
nervi:{fis:"02-mailul-nervos",tema:"portocaliu",bpm:102,gen:"tensiune",ton:-2,f(){
  sc(0,4,{bg:"c",zoom:[1.02,1.07]},(z)=>{z.big("Mailul|pe care vrei|să-l scrii:",{y:128,fit:"rand",max:200,gata:true,at:0,pas:.45});z.semn("!")});
  sc(4,13,{bg:"c",in:"up",zoom:[1,1.1]},(z)=>{
    const m=z.el(`<div style="height:62px;background:var(--k);display:flex;align-items:center;padding:0 24px;font-size:22px;font-weight:700;color:var(--c);justify-content:space-between"><span>Mesaj nou</span><span class="tn" style="color:var(--w)">23:14</span></div><div id="mm" style="padding:22px 24px;font-size:60px;line-height:1.02;font-weight:800;letter-spacing:-.045em"></div>`,"left:26px;top:84px;width:488px;height:500px;background:var(--w);color:var(--k);border-radius:30px;overflow:hidden;box-shadow:14px 16px 0 var(--k)");
    const mm=m.querySelector("#mm");
    // ce se tastează: [bătaie, text]; ștergerea se vede literă cu literă
    const P=[[4.4,"Bună ziua,"],[6.2,"BUNĂ ZIUA."],[7.6,"E A TREIA OARĂ când amânați"],[9.6,"E A TREIA OARĂ CÂND AMÂNAȚI ȘI NU MAI ACCEPT!!!!!!!"]];
    let v="",ev=[],t=4.4;const baga=(s,b0,viteza)=>{let c=0;while(c<v.length&&c<s.length&&v[c]===s[c])c++;let k=0;for(let i=v.length;i>c;i--)ev.push([B(b0)+(k++)*.022,v.slice(0,i-1)]);for(let i=c+1;i<=s.length;i++)ev.push([B(b0)+(k++)*viteza,s.slice(0,i)]);v=s};
    P.forEach(([b,s],i)=>baga(s,b,i>1?.034:.05));ev.forEach(([t],i)=>i%2===0&&fx("tasta",t/BT,.55));
    cadru((t)=>{let s="";for(const [q,x] of ev)if(t>=q)s=x;const g=(t*2.2)%1<.5;mm.innerHTML=s.replace(/!+/,(x)=>`<span style="color:var(--c)">${x}</span>`)+`<span style="display:inline-block;width:5px;height:52px;background:var(--k);margin-left:4px;vertical-align:-7px;opacity:${g?1:0}"></span>`});
    // tastatura: tasta apăsată se aprinde
    const R=["QWERTYUIOP","ASDFGHJKL","ZXCVBNM"],K=[];R.forEach((r,j)=>[...r].forEach((l,i)=>{const w=49,x=18+j*25+i*w+(j===2?26:0);const k=z.el(l,`left:${x}px;top:${628+j*82}px;width:43px;height:70px;border-radius:12px;background:var(--k);color:var(--w);display:grid;place-items:center;font-size:27px;font-weight:700`);K.push(k)}));
    z.el("",`left:118px;top:${628+246}px;width:304px;height:70px;border-radius:12px;background:var(--k)`);
    cadru((t)=>{let u=-9,j=0;ev.forEach(([q],i)=>{if(t>=q&&q>u){u=q;j=i}});K.forEach((k,i)=>{const on=t-u<.09&&(i===(j*7)%26||(t>B(9.6)&&(i===(j*11+3)%26||i===(j*5+9)%26)));k.style.background=on?"var(--w)":"var(--k)";k.style.color=on?"var(--k)":"var(--w)";k.style.transform=on?"translateY(4px) scale(.94)":"none"})});
    for(let i=0;i<9;i++)zgudui(9.6+i*.3,3+i*1.1,.22)});
  sc(13,16.5,{bg:"k",in:"slam"},(z)=>{z.semn("…","bottom:-60px");z.big("Mailul|pe care *trebuie*|să-l scrii:",{y:150,fit:"rand",max:200,pas:.5,at:0})});
  trasnet(16.5,18.5);
  let ap;sc(18.5,28,{bg:"k",zoom:[1,1.02]},(z)=>{const L=[{me:"zi-i ferm, dar frumos, că e a treia amânare",at:.2},{...mailCard({catre:"Popa, depozit",sub:"Marfa comandată",txt:"Bună ziua,<br>E a treia amânare, iar clienții mei așteaptă. Vă rog o dată sigură de livrare, până mâine la 12.",ora:"23:16"}),at:2.8,tip:1.4}];z.chat(L,{jos:660});apasa(z,L[1].el,6.6,7.2)});
  fin(28,"Nervii|rămân la tine.|Mailul pleacă|frumos.",{pas:.6});
}},

/* 3 · Hârtia -------------------------------------------------------------------------- */
hartia:{fis:"03-hartia",tema:"alb",bpm:108,gen:"funk",ton:3,f(){
  const rand=["Prin prezenta vă aducem la cunoștință că,","în temeiul art. 12 alin. (4) lit. c) și al","art. 31 alin. (2) coroborat cu anexa nr. 2,","figurați în evidențele noastre cu obligații","de plată în cuantum de 214 lei, exigibile","la data de 15 ianuarie, sub sancțiunea","calculării de accesorii conform normelor","metodologice în vigoare, cu modificările","și completările ulterioare."];
  const foaie=(sz,w)=>`<div style="width:${w}px;background:#fff;color:#0E0E0D;padding:${sz*1.7}px ${sz*1.5}px;font-family:Georgia,'DejaVu Serif',serif;font-size:${sz}px;line-height:1.62;letter-spacing:0"><div style="display:flex;justify-content:space-between;font-weight:700"><span>Nr. 48.213</span><span style="border:${sz*.12}px solid #0E0E0D;border-radius:50%;width:${sz*3.4}px;height:${sz*3.4}px;display:grid;place-items:center;font-size:${sz*.6}px;transform:rotate(-14deg);opacity:.75">ȘTAMPILĂ</span></div><div style="text-align:center;font-weight:700;font-size:${sz*1.5}px;margin:${sz*.6}px 0 ${sz}px">ÎNȘTIINȚARE</div>${rand.map((r)=>`<div class="r" style="white-space:nowrap">${r}</div>`).join("")}</div>`;
  sc(0,4,{bg:"k",zoom:[1.02,1.06]},(z)=>{z.big("Ai primit|o hârtie.",{y:110,fit:"rand",max:200,gata:true});const h=z.el(foaie(15,400),"left:70px;top:392px;transform:rotate(-5deg);box-shadow:0 30px 80px rgba(0,0,0,.6)");an(h,[{transform:"translateY(560px) rotate(14deg)"},{transform:"translateY(-10px) rotate(-6deg)",offset:.7},{transform:"rotate(-5deg)"}],-.4,.8);fx("hartie",0,1)});
  sc(4,12,{bg:"w",in:"up",puls:.006,zoom:[1,1]},(z)=>{const h=z.el(foaie(27,760),"left:-20px;top:0;transform-origin:0 0");
    cadru((t)=>{const k=cl((t-B(4))/B(8));h.style.transform=`translate(${lerp(10,-190,k)}px,${lerp(-60,-150,k)}px) scale(${lerp(1.05,1.5,k)}) rotate(${lerp(-1.5,1.5,k)}deg)`});
    const nd=[["cine?",36,130,-7,.8],["cât?",330,250,6,2.2],["„lit. c)”?",60,372,4,3.6],["de ce?",300,480,-8,5],["CÂND?!",50,560,-4,6.2]];nd.forEach(([s,x,y,r,at],i)=>tag(z,s,{x,y,rot:r,at,sz:i===4?64:50,css:"padding:14px 34px 18px;letter-spacing:-.04em;background:#0E0E0D;color:#F4F4F1"}))});
  sc(12,15.5,{bg:"k",in:"slam"},(z)=>{z.semn("?");z.big("Citită de|patru ori.|Înțeles:|nimic.",{y:96,fit:"rand",max:150,pas:.6})});
  sc(15.5,17,{bg:"w",in:"flash",puls:0},(z)=>{fx("poza",15.5,1);const h=z.el(foaie(22,620),"left:-30px;top:60px;transform:rotate(-2deg)");z.el(`${[[0,0,"6px 0 0 6px"],[1,0,"6px 6px 0 0"],[0,1,"0 0 6px 6px"],[1,1,"0 6px 6px 0"]].map(([x,y,b])=>`<i style="position:absolute;${x?"right":"left"}:0;${y?"bottom":"top"}:0;width:70px;height:70px;border:0 solid #0E0E0D;border-width:${b}"></i>`).join("")}`,"left:44px;top:120px;width:452px;height:560px")});
  trasnet(17,19);
  sc(19,28.5,{bg:"k",zoom:[1,1.02]},(z)=>z.chat([{html:`<div style="width:250px;height:176px;border-radius:28px 28px 9px 28px;overflow:hidden;background:#fff;border:4px solid var(--c)"><div style="transform:scale(.62) rotate(-3deg);transform-origin:0 0;margin:-8px 0 0 -6px">${foaie(15,410)}</div></div>`,css:"right:26px",at:.1},{me:"ce vor ăștia?",at:.9},{f:"Taxa pe anul trecut: *214 lei*, până pe 15 ianuarie. O plătești și gata, nu e nicio amendă.".replace(/\*(.+?)\*/,"<b style='font-weight:800'>$1</b>"),at:4,tip:2},{me:"atât??",at:7}]));
  fin(28.5,"Faci o poză.|Înțelegi|hârtia.",{bg:"c",pas:.7});
}},

/* 4 · Mama ------------------------------------------------------------------------------ */
mama:{fis:"04-mama",tema:"roz",bpm:93,gen:"lofi",ton:-4,f(){
  const bm=(z,s,y,b,o={})=>{const d=z.el(s,`left:26px;top:${y}px;background:var(--w);color:var(--k);border-radius:44px 44px 44px 12px;padding:24px 34px 30px;font-size:${o.sz||62}px;font-weight:800;letter-spacing:-.05em;line-height:1;transform-origin:0 100%;box-shadow:9px 9px 0 var(--k)`);if(b>=0){an(d,[{opacity:0,transform:"scale(.5)"},{opacity:1,transform:"scale(1.05)",offset:.6},{opacity:1,transform:"none"}],z.a+b,.3);fx("primit",z.a+b,1)}return d};
  const ora=(z,s,y,b)=>{const d=z.el(s,`left:34px;top:${y}px;font-size:24px;font-weight:700`,"tn");if(b>=0)an(d,[{opacity:0},{opacity:1}],z.a+b,.1);return d};
  sc(0,3,{bg:"c",zoom:[1.02,1.05]},(z)=>{z.el(`<div style="width:74px;height:74px;border-radius:50%;background:var(--k);color:var(--c);display:grid;place-items:center;font-size:40px;font-weight:800">M</div><span style="font-size:58px;font-weight:800;letter-spacing:-.05em">Mama</span>`,"left:30px;top:96px;display:flex;align-items:center;gap:18px");bm(z,"„Ai mâncat?”",226,-1,{sz:66});ora(z,"10:12",192,-1);z.semn("?")});
  sc(3,12,{bg:"c",puls:.008},(z)=>{const S=z.el("","inset:0"),q={...z,el:(h,c,k)=>{const d=z.el(h,c,k);S.appendChild(d);return d}};
    [["10:12","Ai mâncat?",74,-1],["13:40","Te-am sunat.",234,.8],["17:05","3 apeluri pierdute",394,2.8],["19:22","Bine, lasă.",540,5.2]].forEach(([o,s,y,b])=>{ora(q,o,y,b);bm(q,s,y+31,b,{sz:s.length>14?46:56})});fx("suna",2.8+3,.5);
    an(S,[{transform:"none"},{transform:"translateY(-40px)"}],8,.4);zgudui(8.2,7)});
  sc(12,16,{bg:"k",in:"slam",zoom:[1,1.07]},(z)=>{z.big("„Bine,|lasă.”",{y:104,fit:"rand",max:200,at:0,pas:.25});z.big("= nu e bine|deloc.",{y:500,max:78,at:1.8,pas:.3,col:"var(--c)"});z.semn("!","bottom:-230px")});
  trasnet(16,18);
  sc(18,26,{bg:"k",zoom:[1,1.02]},(z)=>z.chat([{ora:"18:30",at:.1},{not:"Ai zis că azi o suni pe mama. Acum e un moment bun.",at:.5},{me:"bine că mi-ai zis",at:3},{html:`<div style="display:flex;align-items:center;gap:16px;background:#232322;border-radius:30px;padding:18px 26px 20px;width:496px"><span style="width:58px;height:58px;border-radius:50%;background:var(--c);display:grid;place-items:center"><svg width="30" height="30" viewBox="0 0 24 24" style="fill:var(--k)"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .57 3.6 1 1 0 0 1-.25 1z"/></svg></span><span><b style="font-size:27px;letter-spacing:-.02em">Mama</b><br><span style="font-size:22px;color:#A3A39C">Apel de 42 de minute</span></span></div>`,css:"left:22px",at:4.8},{ora:"primele 40: „ai mâncat?”",at:6,gol:2}]));
  fin(26,"Să suni|nu costă.|Să uiți, da.",{pas:.6});
}},

/* 5 · Scuze -------------------------------------------------------------------------------- */
scuze:{fis:"05-noua-scuze",tema:"albastru",bpm:126,gen:"house",ton:5,voce:["../voce-apel.mp3",0],f(){
  sc(0,4,{bg:"c",zoom:[1.02,1.06]},(z)=>{z.big("„Azi merg|la sală.”",{y:150,fit:"rand",max:200,gata:true});tag(z,"07:30, plin de energie",{y:86,gata:true,rot:-2,sz:25});z.semn("9","bottom:-170px")});
  const sq=[["plouă.",1.75],["nu plouă, dar|poate.",1.75],["am mâncat.",1.75],["n-am|mâncat.",1.75],["e prea|devreme.",1.75],["e prea|târziu.",1.75],["mă doare|un genunchi.",1.75],["celălalt|genunchi.",1.75],["de luni.",3]];
  let b=4;sq.forEach(([s,d],i)=>{const bg=["k","c","w"][i%3];sc(b,b+d,{bg,in:i%2?"stanga":"slam",zoom:[1,1.08],rot:[i%2?1.2:-1.2,0]},(z)=>{
    z.el(String(i+1),`right:14px;top:${s.includes("|")?430:330}px;font-size:420px;font-weight:800;letter-spacing:-.08em;line-height:.8;opacity:${bg==="k"?.16:.12};color:${bg==="k"?"var(--c)":"var(--k)"}`,"tn");
    z.big(s,{y:150,fit:"rand",max:190,at:0,pas:.22,lh:.92})});b+=d});
  // 4 + 8*1,75 + 3 = 21
  trasnet(21,23,"18:30");
  sc(23,34.4,{bg:"k",puls:0,zoom:[1,1.03]},(z)=>{
    z.el("","inset:0;background:linear-gradient(180deg,color-mix(in srgb,var(--c) 30%,var(--k)),var(--k) 62%)");
    const s=z.el("Te sună",`left:0;right:0;top:122px;text-align:center;font-size:27px;font-weight:500;color:#CFCFC8`,"tn");
    z.el("Fulger","left:0;right:0;top:158px;text-align:center;font-size:84px;font-weight:700;letter-spacing:-.05em;line-height:1.1");
    const R=B(26.2);const av=z.el(`<div style="width:210px;height:210px;border-radius:50%;background:var(--k);display:grid;place-items:center;border:4px solid var(--c)">${bolt(116)}</div>`,"left:165px;top:300px");
    const ri=[0,1,2].map(()=>z.el("","left:165px;top:300px;width:210px;height:210px;border-radius:50%;border:4px solid var(--c)"));
    cadru((t)=>{const k=t-B(23);ri.forEach((r,i)=>{const q=(k*.9+i/3)%1,on=t<R;r.style.transform=`scale(${1+q*.75})`;r.style.opacity=on?(.7*(1-q)).toFixed(2):Math.max(0,.5*Math.abs(Math.sin(t*9+i*2))*(t<R+.35+3.4&&t>R+.35?1:0)).toFixed(2);if(!on)r.style.transform=`scale(${1+.1*(i+1)+.05*Math.sin(t*11+i)})`});av.style.transform=t<R?`rotate(${(Math.sin(k*42)*2.2*((k*1.2)%1<.55?1:0)).toFixed(2)}deg)`:"none";s.textContent=t<R?"Te sună":`00:0${Math.min(9,Math.floor(t-R))}`});
    fx("suna",23.1,1);fx("suna",24.9,1);
    const but=(x,c,cc,rot,l)=>z.el(`<div style="width:104px;height:104px;border-radius:50%;background:${c};display:grid;place-items:center"><svg width="50" height="50" viewBox="0 0 24 24" style="fill:${cc};transform:rotate(${rot}deg)"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .57 3.6 1 1 0 0 1-.25 1z"/></svg></div><div style="text-align:center;font-size:21px;margin-top:9px;color:#CFCFC8">${l}</div>`,`left:${x}px;top:566px`);
    const r=but(90,"#FF453A","#fff",135,"Respinge"),g=but(346,"var(--c)","var(--k)",0,"Răspunde");an(g,[{transform:"none"},{transform:"scale(.86)"},{transform:"none"}],26,.25);fx("click",26.1,1);[r,g].forEach((e)=>an(e,[{opacity:1},{opacity:0}],26.3,.15));
    CL.voce=["../voce-apel.mp3",R+.4];const w=["Ziceai","că","azi","mergi","la","sală.","Încă","în","picioare?"],tt=[0,.48,.8,1.12,1.44,1.6,2.36,2.587,2.68];
    const c=z.el(w.map((x,i)=>`<span style="display:inline-block;margin:0 .13em">${x}${i===2||i===5?"</span><br><span>":""}</span>`).join(""),"left:30px;right:30px;top:566px;text-align:center;font-size:52px;line-height:1.08;font-weight:800;letter-spacing:-.045em");
    [...c.querySelectorAll("span")].filter((e)=>e.textContent.trim()).forEach((e,i)=>an(e,[{opacity:0,transform:"translateY(16px)"},{opacity:1,transform:"none"}],(R+.4+tt[Math.min(i,8)])/BT,.18))});
  fin(34.4,"Scuzele tale|le știe|pe de rost.",{pas:.6});
}},

/* 6 · Dicționar ------------------------------------------------------------------------------ */
dictionar:{fis:"06-dictionar",tema:"mov",bpm:108,gen:"funk",ton:-5,f(){
  const d=(a,b,cuv,inseamna,inn,first)=>sc(a,b,{bg:"c",in:inn,zoom:[1,1.04]},(z)=>{
    z.big(cuv,{y:first?170:128,fit:"rand",max:176,gata:first,at:0,pas:.2,lh:.94});
    const p=z.el("","left:0;right:0;top:470px;bottom:0;background:var(--k)");an(p,[{transform:"translateY(100%)"},{transform:"none"}],a+1.5,.3,"cubic-bezier(.2,.9,.2,1)");fx("pumn",a+1.6,.7);
    z.el("=","left:30px;top:474px;font-size:78px;font-weight:800;color:var(--c);line-height:1").animate&&0;const eq=z.cam.lastChild;an(eq,[{opacity:0,transform:"scale(.3)"},{opacity:1,transform:"none"}],a+1.7,.2);
    z.big(inseamna,{y:548,x:30,w:470,max:165,at:1.9,col:"var(--w)",fx:"slam",lh:.98});zgudui(a+1.9,6)});
  sc(0,3,{bg:"k",zoom:[1.02,1.05]},(z)=>{z.semn("=","bottom:-250px");z.big("Ce zice|lumea și ce|*înseamnă*",{y:150,fit:"rand",max:180,gata:true,at:0,pas:.35});tag(z,"mic dicționar",{y:90,gata:true,rot:-2,sz:26})});
  d(3,7,"„Mâine”","niciodată","zig");d(7,11,"„Te sun|eu.”","nu te sun","up");d(11,15,"„Ajung în|5 minute.”","abia plec","stanga");d(15,19,"„Mă mai|gândesc.”","nu","up");
  trasnet(19,21);
  sc(21,28.5,{bg:"k",zoom:[1,1.05]},(z)=>{z.big("„Îți amintesc|la 18:00.”",{y:120,fit:"rand",max:120,at:0,pas:.3,col:"var(--c)"});
    z.el("=","left:30px;top:348px;font-size:70px;font-weight:800;line-height:1");an(z.cam.lastChild,[{opacity:0},{opacity:1}],23,.1);
    const c=z.el("17:58","left:18px;top:408px;font-size:180px;font-weight:800;letter-spacing:-.075em;line-height:1","tn");an(c,[{opacity:0,transform:"scale(1.3)"},{opacity:1,transform:"none"}],23.1,.2);cadru((t)=>{const b=t/BT;c.textContent=b<24?"17:58":b<25?"17:59":"18:00";c.style.color=b>=25?"var(--c)":"var(--w)"});fx("tic",23.1,.8);fx("tic",24,.8);zgudui(25,9);
    const n=z.el(`<div class="ic">${bolt(34)}</div><div style="flex:1"><b>Fulger <em>acum</em></b><p>E 18:00. Sun-o pe Ioana.</p></div>`,"top:596px;left:22px;right:22px","not");an(n,[{opacity:0,transform:"translateY(-60px) scale(.9)"},{opacity:1,transform:"none"}],25.1,.35);fx("notif",25,1)});
  fin(28.5,"Zice 18:00.|E 18:00.",{pas:.9});
}},

/* 7 · 1.284 necitite ----------------------------------------------------------------------------- */
necitite:{fis:"07-1284-necitite",tema:"verde",bpm:128,gen:"house",ton:2,f(){
  sc(0,5,{bg:"c",zoom:[1.02,1.05]},(z)=>{const n=z.el("1.284",`left:14px;top:150px;width:520px;font-size:206px;font-weight:800;letter-spacing:-.085em;line-height:.95`,"tn");z.big("mailuri necitite",{y:352,fit:"rand",max:90,gata:true});
    cadru((t)=>{const k=cl((t-.55)/1.5),v=t<.5?1284:Math.round(lerp(1190,1284,eo(k)));n.textContent=v.toLocaleString("ro-RO")});for(let i=0;i<14;i++)fx("tic",1.2+i*.22,.45);
    z.el(`<svg width="640" height="470" viewBox="0 0 64 47" fill="none" stroke-width="2.4" stroke-linejoin="round" style="stroke:var(--k)"><rect x="2" y="2" width="60" height="43" rx="6"/><path d="M4 6l28 22L60 6"/></svg>`,"left:-40px;top:560px;transform:rotate(-6deg)")});
  const E=["Reducere 70%!","Newsletter","Ultima șansă!","Ți-e dor de noi?","Newsletter","Chiar ultima șansă!","Coșul tău te așteaptă","Newsletter","Ofertă doar azi","Doar azi (din nou)","Am actualizat termenii","Newsletter","Ultima, pe bune!","Punctele tale expiră"];
  const X=E.map((_,i)=>[[24,150,60,196,30,96,40,220,70,150,26,200,60,120][i],78+i*61,(rnd()-.5)*9]);
  const plic=(z,s,x,y,r,on)=>z.el(`<svg width="32" height="24" viewBox="0 0 32 24" fill="none" stroke-width="3" stroke-linejoin="round" style="flex:none;stroke:currentColor"><rect x="2" y="2" width="28" height="20" rx="4"/><path d="M3 4l13 10L29 4"/></svg><span>${s}</span>`,`left:${x}px;top:${y}px;display:flex;gap:12px;align-items:center;white-space:nowrap;background:${on?"var(--c)":"var(--k)"};color:${on?"var(--k)":"var(--w)"};border-radius:24px;padding:19px 26px 22px;font-size:31px;font-weight:700;letter-spacing:-.03em;transform:rotate(${r}deg);box-shadow:0 0 0 3px var(--c)`);
  sc(5,15,{bg:"c",in:"cut",puls:.015},(z)=>{E.forEach((s,i)=>{const [x,y,r]=X[i],d=plic(z,s,x,y,r);const b=5+i*.62-Math.max(0,i-6)*.22;an(d,[{opacity:0,transform:`translateY(-90px) scale(1.5) rotate(${r+12}deg)`},{opacity:1,transform:`rotate(${r}deg)`}],b,.2);fx("pop",b,.5+.03*i);zgudui(b,2+i*.4,.14)})});
  sc(15,19,{bg:"k",in:"slam",zoom:[1,1.08]},(z)=>{z.semn("1","bottom:-170px");z.big("Unul singur|conta.",{y:150,fit:"rand",max:180,pas:.7});});
  trasnet(19,21.2);
  sc(21.2,32,{bg:"k",zoom:[1,1.02]},(z)=>z.chat([{me:"am ceva important?",at:.2},{pas:"Mă uit în mail",at:1.4,cat:1.5},{pas:"Citesc mailul",at:3.1,cat:1.4},{f:"Da, unul: banca. Cardul îți expiră vineri, îl ridici de la sediu.",at:5.4,tip:.8},{f:"Restul sunt reclame.",at:7.9,tip:.9}]));
  fin(32,"1.283|pot aștepta.",{pas:.9});
}},

/* 8 · Scrie ca tine ---------------------------------------------------------------------------------- */
catine:{fis:"08-cum-scrii-tu",tema:"portocaliu",bpm:96,gen:"lofi",ton:1,f(){
  sc(0,4,{bg:"c",zoom:[1.02,1.05]},(z)=>{z.el(`<div style="width:74px;height:74px;border-radius:50%;background:var(--k);color:var(--c);display:grid;place-items:center;font-size:40px;font-weight:800">V</div><span style="font-size:58px;font-weight:800;letter-spacing:-.05em">Vlad</span>`,"left:30px;top:96px;display:flex;align-items:center;gap:18px");
    z.el("ieșim la o bere diseară?","left:26px;top:200px;width:470px;background:var(--w);color:var(--k);border-radius:44px 44px 44px 12px;padding:26px 34px 34px;font-size:78px;font-weight:800;letter-spacing:-.055em;line-height:.98;box-shadow:10px 12px 0 var(--k)");z.semn("?")});
  sc(4,11,{bg:"w",in:"up",zoom:[1,1.04]},(z)=>{z.s.style.setProperty("--ac","var(--k)");tag(z,"cum ar scrie un robot",{y:84,at:.1,rot:-2,sz:29});
    z.big("Stimate Vlad,|Mulțumesc pentru|amabila invitație.|Din păcate, nu voi|putea participa.",{y:180,max:62,lh:1.1,at:.5,pas:.7,wt:600,fx:"urca",son:"tasta"});
    const s=z.el("cine-i ăsta?","left:96px;top:596px;background:var(--c);color:var(--k);font-size:66px;font-weight:800;letter-spacing:-.05em;padding:10px 34px 20px;border-radius:24px;transform:rotate(-7deg);box-shadow:9px 9px 0 var(--k)");an(s,[{opacity:0,transform:"scale(2.4) rotate(-20deg)"},{opacity:1,transform:"rotate(-7deg)"}],z.a+4.6,.16);fx("pumn",z.a+4.7,1);zgudui(z.a+4.7,12)});
  sc(11,14.5,{bg:"k",in:"slam"},(z)=>{z.semn("„","bottom:-420px");z.big("Tu nu vorbești|așa.",{y:200,fit:"rand",max:190,pas:.6})});
  trasnet(14.5,16.5);
  sc(16.5,26,{bg:"k",zoom:[1,1.02]},(z)=>z.chat([{me:"zi-i lui Vlad că nu pot",at:.2},{f:"„frate, azi sunt rupt, abia mă mișc. bagăm vineri?”",at:2.9,tip:1.7},{me:"exact așa aș fi zis",at:6.2},{f:"Știu.",at:7.7,tip:.8}]));
  fin(26,"Vlad|n-o să știe|niciodată.",{pas:.65});
}},

/* 9 · Ia și lapte ----------------------------------------------------------------------------------------- */
lapte:{fis:"09-ia-si-lapte",tema:"albastru",bpm:112,gen:"funk",ton:0,f(){
  const lapte=(w,l="#0E0E0D")=>`<svg width="${w}" height="${w*1.5}" viewBox="0 0 100 150"><path d="M22 48 34 20h32l12 28v96a4 4 0 0 1-4 4H26a4 4 0 0 1-4-4z" fill="#F4F4F1" stroke="${l}" stroke-width="5" stroke-linejoin="round"/><path d="M34 20V8h32v12M22 48h56M34 20l8 28M66 20l-8 28" fill="none" stroke="${l}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><rect x="22" y="78" width="56" height="42" fill="#0E0E0D"/><text x="50" y="106" text-anchor="middle" font-family="G" font-weight="800" font-size="19" letter-spacing="-.8" style="fill:var(--c)">LAPTE</text></svg>`;
  sc(0,4,{bg:"c",zoom:[1.02,1.05]},(z)=>{z.big("„Ia și|lapte.”",{y:104,fit:"rand",max:205,gata:true,lh:.9});const l=z.el(lapte(330),"left:105px;top:470px;transform-origin:50% 100%");cadru((t)=>l.style.transform=`rotate(${(Math.sin(t*Math.PI/BT)*3.2).toFixed(2)}deg)`)});
  sc(4,12.5,{bg:"c",in:"cut",puls:.014},(z)=>{[["+ ouă",30,94,-3,0],["+ detergent",92,206,2,1.4],["+ becuri, din alea mici",24,322,-2,2.8],["+ ceva dulce",84,426,4,4.2],["+ știi tu ce",34,536,-4,5.6]].forEach(([s,x,y,r,b],i)=>tag(z,s,{x,y,rot:r,at:b,sz:i===2?40:62,css:`padding:${i===2?"18px 30px 22px":"14px 36px 22px"};letter-spacing:-.05em;font-weight:800;${i%2?"background:var(--w);color:var(--k)":""}`}));fx("pumn",9.7,.6)});
  sc(12.5,17.5,{bg:"k",in:"slam",zoom:[1,1.06]},(z)=>{tag(z,"la magazin, 18:20",{y:92,at:.1,rot:-2,sz:27});z.big("„…parcă|lapte?”",{y:170,fit:"rand",max:190,at:.5,pas:.5});const l=z.el(lapte(240,"#0E0E0D"),"left:150px;top:500px");an(l,[{transform:"translateY(300px)"},{transform:"none"}],13.6,.4)});
  trasnet(17.5,19.5);
  sc(19.5,30.5,{bg:"k",zoom:[1,1.02]},(z)=>z.chat([{html:`<div style="background:var(--c);color:var(--k);border-radius:32px 32px 9px 32px;padding:18px 24px;display:flex;align-items:center;gap:14px"><svg width="34" height="34" viewBox="0 0 24 24" style="fill:var(--k)"><path d="M7 4.5v15l12-7.5z"/></svg><span style="display:flex;gap:4px;align-items:center;height:36px">${Array.from({length:24},(_,i)=>`<i style="width:5px;border-radius:3px;background:var(--k);height:${8+Math.abs(Math.sin(i*1.7)*Math.cos(i*.6))*28}px"></i>`).join("")}</span><b class="tn" style="font-size:22px">0:08</b></div>`,css:"right:26px",at:.1},{f:"Am notat tot. Ți le trimit la 18:10, când pleci de la muncă.",at:2.1,tip:1.1},{ora:"18:10",at:4.8},{not:"Lapte, ouă, detergent, două becuri mici, ceva dulce. Și da, știu eu ce.",at:5.1},{me:"ești un geniu",at:8.6}]));
  fin(30.5,"Ai luat tot.|Și laptele.",{pas:.8});
}},

/* 10 · 37 de taburi --------------------------------------------------------------------------------------------- */
taburi:{fis:"10-37-de-taburi",tema:"roz",bpm:140,gen:"trap",ton:-3,f(){
  const tb=(z,s,x,y,w,r)=>z.el(`<div style="height:44px;background:var(--k);display:flex;align-items:center;gap:8px;padding:0 16px">${[0,1,2].map(()=>`<i style="width:13px;height:13px;border-radius:50%;background:var(--c)"></i>`).join("")}<span style="margin-left:auto;color:var(--w);font-size:24px;line-height:1">×</span></div><div style="padding:14px 18px 20px;font-size:${w>300?34:28}px;line-height:1.04;font-weight:800;letter-spacing:-.045em">${s}</div>`,`left:${x}px;top:${y}px;width:${w}px;background:var(--w);color:var(--k);border-radius:20px;overflow:hidden;box-shadow:0 0 0 4px var(--k);transform:rotate(${r}deg)`);
  sc(0,5,{bg:"c",zoom:[1.02,1.05]},(z)=>{z.big("Creierul tău:|37 de taburi|deschise.",{y:128,fit:"rand",max:150,gata:true,pas:.5});z.semn("37","font-size:560px;bottom:-110px;letter-spacing:-.09em")});
  const L=[["să sun la service",20,84,300,-3],["factura la gaz",250,150,270,4],["ce-i dăm Mariei?",40,262,280,2],["parola aia. care?",246,316,280,-5],["programare dentist",12,420,300,-2],["mailul către bloc",236,492,290,3],["să cumpăr pâine",60,590,280,-4],["revizia, luna asta?",230,660,290,2],["a zis 5 sau 5 jumate?",20,744,310,4],["ce era azi?",290,812,240,-6]];
  let DD;sc(5,16,{bg:"c",in:"cut",puls:.01},(z)=>{L.forEach(([s,x,y,w,r],i)=>{const b=5+i*.75,d=tb(z,s,x,y,w,r);an(d,[{opacity:0,transform:`scale(.2) rotate(${r+20}deg)`},{opacity:1,transform:`scale(1.06) rotate(${r}deg)`,offset:.6},{opacity:1,transform:`rotate(${r}deg)`}],b,.24);fx("pop",b,.7)});
    const n=z.el("37","right:26px;top:14px;font-size:44px;font-weight:800;background:var(--k);color:var(--c);border-radius:99px;padding:6px 24px 10px;letter-spacing:-.04em","tn");cadru((t)=>{n.textContent=Math.round(lerp(3,37,cl((t/BT-5)/8)))})});
  sc(16,22,{bg:"k",in:"slam",zoom:[1,1.12]},(z)=>{const d=tb(z,"De ce am intrat|în bucătărie?".replace("|","<br>"),24,200,492,-2);d.querySelector("div:nth-child(2)").style.cssText+=";font-size:64px;padding:26px 24px 36px;color:#0E0E0D";fx("pumn",16,1);z.semn("?")});
  trasnet(22,24.8);
  sc(24.8,38.4,{bg:"k",zoom:[1,1.02]},(z)=>z.chat([{me:"service, gaz, dentist, cadou Maria, revizie. ține tu minte",at:.2},{f:"Le țin eu. Service și dentist mâine la 10, gazul joi, cadoul sâmbătă.",at:3.6,tip:1.8},{me:"și de ce am intrat în bucătărie?",at:7.4},{f:"Asta nu mi-ai zis. Dar apă ai băut azi?",at:10.6,tip:1.6}]));
  fin(38.4,"Închide|taburile din|cap.",{pas:.9,max:150});
}},

/* 11 · A cui e ziua? ------------------------------------------------------------------------------------------------- */
ziua:{fis:"11-a-cui-e-ziua",tema:"mov",bpm:124,gen:"house",ton:-1,f(){
  const tort=(w)=>`<svg width="${w}" height="${w*.86}" viewBox="0 0 200 172" fill="none" stroke="#0E0E0D" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"><path d="M22 168V98a12 12 0 0 1 12-12h132a12 12 0 0 1 12 12v70z" fill="#F4F4F1"/><path d="M22 112c13 0 13 14 26 14s13-14 26-14 13 14 26 14 13-14 26-14 13 14 26 14 13-14 26-14" /><path d="M60 86V52M100 86V46M140 86V52"/><g fill="#0E0E0D" stroke="none"><path d="M60 22c7 9 9 13 9 18a9 9 0 0 1-18 0c0-5 2-9 9-18zM100 16c7 9 9 13 9 18a9 9 0 0 1-18 0c0-5 2-9 9-18zM140 22c7 9 9 13 9 18a9 9 0 0 1-18 0c0-5 2-9 9-18z"/></g></svg>`;
  sc(0,4,{bg:"c",zoom:[1.02,1.05]},(z)=>{z.big("Azi e ziua|cuiva.",{y:126,fit:"rand",max:200,gata:true});z.el(tort(460),"left:40px;top:500px")});
  sc(4,7,{bg:"k",in:"slam"},(z)=>{z.semn("!");z.big("Știi *sigur*|că e azi.",{y:150,fit:"rand",max:170,pas:.6})});
  sc(7,15,{bg:"c",in:"up",puls:.018},(z)=>{z.big("A cui?",{y:110,fit:"rand",max:190,at:0});const n=["Andrei?","Maria?","Șeful?","Ioana?","Nașul?","Vecinul?","Soacra??"];const d=z.el("",`left:0;right:0;top:360px;height:190px;background:var(--k);color:var(--c);display:grid;place-items:center;font-size:112px;font-weight:800;letter-spacing:-.06em;overflow:hidden`);const s=document.createElement("span");d.appendChild(s);
    const M=[0,1,2,3,4,5,6,0,1,2,3,4,5,6].map((i,k)=>[8+k*.5,i]);cadru((t)=>{const b=t/BT;let c=M[0],q=0;for(const m of M)if(b>=m[0]){c=m}q=cl((b-c[0])/.3);s.textContent=n[c[1]];s.style.transform=`translateY(${((1-eo(q))*110).toFixed(1)}px)`;d.style.opacity=b>=7.8?1:0});M.forEach(([b])=>fx("tic",b,.8));z.el(tort(300),"left:120px;top:610px")});
  trasnet(15,17.2);
  sc(17.2,33,{bg:"k",zoom:[1,1.02]},(z)=>{const L=[{ora:"09:00",at:.1},{not:"E ziua lui Andrei. Îi scriem ceva?",at:.4},{me:"da, ceva frumos",at:3},{card:`<div class="t" style="padding-top:20px"><span style="color:#A3A39C;font-size:21px">SMS către Andrei</span><br>La mulți ani, bătrâne! Sănătate multă și să ne vedem mai des anul ăsta.</div><div class="j"><div class="btn">Trimite SMS</div><div class="btn g" style="left:226px">Copiază</div><div class="ok">${bifa(30)}Trimis de pe numărul tău</div></div>`,at:5.6,tip:1.5},{html:`<div style="background:#3A3A39;border-radius:32px 32px 32px 9px;padding:17px 24px 19px;font-size:30px;font-weight:500;letter-spacing:-.02em">Ai ținut minte!!</div>`,css:"left:26px",at:11.4},{me:"normal, frate",at:13}];z.chat(L,{jos:650});apasa(z,L[3].el,8.6,9.4)});
  fin(33,"Pari atent.|Contează.",{pas:.9});
}},

/* 12 · Putea fi un mail --------------------------------------------------------------------------------------------------- */
sedinta:{fis:"12-putea-fi-un-mail",tema:"alb",bpm:100,gen:"tensiune",ton:4,f(){
  sc(0,5,{bg:"w",zoom:[1.02,1.05]},(z)=>{z.s.style.setProperty("--ac","var(--k)");z.big("Ședința asta|putea fi|un mail.",{y:128,fit:"rand",max:180,gata:true,pas:.5});z.el(`<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">${["PO","AN","TU","IM"].map((x,i)=>`<div style="height:170px;border-radius:26px;background:var(--k);display:grid;place-items:center"><span style="width:86px;height:86px;border-radius:50%;background:${i===2?"var(--c)":"#3A3A37"};color:${i===2?"var(--k)":"var(--w)"};display:grid;place-items:center;font-size:34px;font-weight:800">${x}</span></div>`).join("")}</div>`,"left:30px;top:590px;width:480px")});
  sc(5,12,{bg:"k",in:"up"},(z)=>{z.big("Mailul ăsta|putea fi|un rând.",{y:128,fit:"rand",max:180,at:0,pas:.5});
    const t="Bună ziua tuturor, Sper că vă găsesc bine. Revin asupra discuției noastre de săptămâna trecută, în contextul celor stabilite anterior, și aș dori să vă aduc la cunoștință, cu titlu informativ, faptul că, din motive obiective ce țin de disponibilitatea participanților, ședința programată inițial pentru miercuri se va reprograma pentru ziua de joi, la aceeași oră, respectiv ora 10. Vă mulțumesc anticipat pentru înțelegere și vă stau la dispoziție pentru orice eventuale clarificări suplimentare. O zi frumoasă în continuare, cu deosebită considerație,";
    const d=z.el(t,"left:30px;top:596px;width:480px;font-size:25px;line-height:1.3;color:#8A8A83;font-weight:500");an(d,[{transform:"translateY(330px)"},{transform:"none"}],6.6,.5);an(d,[{transform:"none"},{transform:"translateY(-90px)"}],7.6,3,"linear")});
  sc(12,15,{bg:"w",in:"zig",muchie:"var(--k)"},(z)=>{z.semn(":","bottom:-120px;right:60px");z.big("Rândul|ăsta:",{y:150,fit:"rand",max:200,at:.1,pas:.5})});
  trasnet(15,17);
  sc(17,26,{bg:"k",zoom:[1,1.03]},(z)=>z.chat([{me:"ce zice mailul ăla lung de la Popa?",at:.2},{pas:"Citesc mailul",at:1.7,cat:1.5},{f:`<span style="font-size:52px;font-weight:800;letter-spacing:-.045em;line-height:1.02;display:block;padding:4px 0 6px">Ședința e joi, la 10.</span>`,at:4.2,tip:.9},{me:"și?",at:6},{f:`<span style="font-size:52px;font-weight:800;letter-spacing:-.045em;line-height:1.02;display:block;padding:4px 0 6px">Atât.</span>`,at:7.3,tip:.8}]));
  fin(26,"Ți-a rămas|o oră.",{pas:.8});
}},

/* 13 · De ce? ------------------------------------------------------------------------------------------------------------------ */
dece:{fis:"13-de-ce",tema:"verde",bpm:132,gen:"funk",ton:-2,f(){
  sc(0,4,{bg:"c",zoom:[1.02,1.05]},(z)=>{z.big("De ce e|cerul|albastru?",{y:150,fit:"rand",max:190,gata:true,pas:.5});tag(z,"copilul, 5 ani, ora 21:00",{y:88,gata:true,rot:-2,sz:26});z.semn("?")});
  [["De ce nu|cade Luna?","k","slam",3.4],["De ce dorm|peștii cu ochii|deschiși?","w","stanga",3.6],["De ce ai|păr în nas?","c","slam",3.2],["De ce?","k","slam",1.6],["De ce?","w","slam",1.4],["DE CE?","c","slam",1.8]].reduce((b,[s,bg,inn,d],i)=>{sc(b,b+d,{bg,in:inn,zoom:[1,1.09],rot:[i%2?1.4:-1.4,0]},(z)=>{z.semn("?");z.big(s,{y:i>2?190:150,fit:"rand",max:i>2?210:180,at:0,pas:.35,rot:0})});return b+d},4);
  // 4 + 15 = 19
  sc(19,24,{bg:"k",in:"up"},(z)=>{z.big("„Întreabă-l|pe tata.”",{y:120,fit:"rand",max:120,at:0,pas:.3});z.big("„Întreab-o|pe mama.”",{y:380,fit:"rand",max:120,at:2.2,pas:.3,col:"var(--c)"})});
  trasnet(24,26.4);
  sc(26.4,37,{bg:"k",zoom:[1,1.02]},(z)=>z.chat([{me:"explică-mi ca la 5 ani de ce e cerul albastru",at:.2},{f:"Lumina Soarelui are toate culorile. Albastrul se împrăștie prin aer cel mai mult, așa că îl vezi peste tot.",at:3.4,tip:1.8},{me:"a zis „și de ce?”",at:7},{f:"Mă așteptam. Zi-i să se așeze.",at:9,tip:1}]));
  fin(37,"Are răbdare|la toate|„de ce”-urile.",{pas:.8});
}},

/* 14 · 01:47 ---------------------------------------------------------------------------------------------------------------------- */
ex:{fis:"14-ora-01-47",tema:"mov",bpm:84,gen:"noapte",ton:-7,f(){
  sc(0,3,{bg:"k",zoom:[1.02,1.07],puls:.006},(z)=>{z.el("","inset:0;background:radial-gradient(70% 45% at 50% 34%,color-mix(in srgb,var(--c) 38%,transparent),transparent 75%)");z.el("01:47","left:0;right:0;top:170px;text-align:center;font-size:184px;font-weight:800;letter-spacing:-.075em;line-height:1;color:var(--c)","tn");z.big("Ești pe cale să faci|o prostie.",{y:400,mij:true,max:58,gata:true,at:0,pas:.6,lh:1.02,son:null})});
  sc(3,5.6,{bg:"c",in:"slam"},(z)=>{z.semn("!");z.big("„Doar|un salut.”",{y:150,fit:"rand",max:200,pas:.4})});
  trasnet(5.6,7.2);
  sc(7.2,18.4,{bg:"k",puls:.006,zoom:[1,1.02]},(z)=>z.chat([{me:"îi scriu la ex?",at:.2},{f:"La 01:47? Nu.",at:1.5,tip:.8},{me:"doar un salut",at:2.7},{f:"„Salut” la ora asta nu e salut.",at:4,tip:.8},{me:"și dacă răspunde?",at:5.3},{f:"O să răspundă „cine e?”.",at:6.6,tip:.8},{me:"…",at:7.9},{me:"noapte bună",at:8.8},{f:"Noapte bună. Mâine o să-mi mulțumești.",at:10,tip:.7}]));
  sc(18.4,22,{bg:"k",in:"flash",puls:.006},(z)=>{z.el("08:30","left:0;right:0;top:170px;text-align:center;font-size:184px;font-weight:800;letter-spacing:-.075em;line-height:1","tn");fx("notif",18.5,.5);const d=z.el("mulțumesc","right:26px;top:420px;font-size:64px;font-weight:800;letter-spacing:-.05em;padding:18px 36px 28px;border-radius:46px 46px 12px 46px;max-width:none;line-height:1","b me");d.style.position="absolute";an(d,[{opacity:0,transform:"translate(40px,30px) scale(.5)"},{opacity:1,transform:"none"}],20,.3);fx("trimis",20,1)});
  fin(22,"Prietenii buni|zic și „nu”.",{pas:.7});
}},

/* 15 · Notițe ------------------------------------------------------------------------------------------------------------------------ */
notite:{fis:"15-notite",tema:"portocaliu",bpm:106,gen:"lofi",ton:2,f(){
  const nota=(a,b,s,intreb,inn,o={})=>sc(a,b,{bg:"c",in:inn,zoom:[1,1.05]},(z)=>{z.el(`<div style="position:absolute;inset:0;background:repeating-linear-gradient(180deg,transparent 0 68px,rgba(14,14,13,.14) 68px 71px)"></div><div style="position:absolute;left:58px;top:0;bottom:0;width:3px;background:var(--c)"></div>`,"left:26px;top:86px;width:488px;height:520px;background:var(--w);border-radius:28px;overflow:hidden;box-shadow:14px 16px 0 var(--k);transform:rotate(-1.5deg)");
    z.big(s,{x:104,w:366,y:o.y||170,max:92,at:.1,pas:.3,lh:1.02,col:"var(--k)",fx:"tip",vit:.05});tag(z,intreb,{x:o.x||150,y:548,rot:-5,at:1.9,sz:44,css:"padding:14px 32px 20px;letter-spacing:-.04em"});zgudui(a+1.9,6)});
  sc(0,3,{bg:"c",zoom:[1.02,1.05]},(z)=>{z.big("Notițele|mele, după|o lună:",{y:140,fit:"rand",max:180,gata:true,pas:.5});z.semn("?")});
  nota(3,6.6,"cumpără|chestia","ce chestie?","up");nota(6.6,10.2,"4829!!","4829 ce?","cut",{y:210,x:190});nota(10.2,13.8,"sunat ăla|cu ușa","care ăla?","cut",{x:180});nota(13.8,17,"NU UITA!!!","…","cut",{y:210,x:320});
  trasnet(17,19);
  sc(19,29,{bg:"k",zoom:[1,1.02]},(z)=>z.chat([{me:"ce era „chestia” aia?",at:.2},{f:"Garnitura de la chiuvetă, de jumătate de țol. Mi-ai zis duminică.",at:2.4,tip:1.4},{me:"și ăla cu ușa?",at:5.4},{f:"Nea Costel. Vine marți la 9.",at:7.4,tip:1.2}]));
  fin(29,"Tu notezi.|El ține minte.",{pas:.8});
}},
};
for(const k in CLIPURI){const f=CLIPURI[k].f;CLIPURI[k].f=function(){f.call(this)}}
