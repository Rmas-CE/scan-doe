/* ============================================================
   OCR ng DOE Energy Label (ginagamit ng index.html)
   Kailangan: Tesseract.js at jsQR (naka-load bago ang file na ito)
   ============================================================ */

/* ---------- Basahin ang text ng label ---------- */
function parseLabel(text){
  const L=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const all=L.join('\n');
  const fix0=s=>s.replace(/(?<=\d)[Oo]|[Oo](?=\d)/g,'0');
  const num=s=>s?parseFloat(s.replace(/,/g,'')):'';
  const m=(re)=>{const r=all.match(re);return r?r:null};
  const out={};
  const cat=L.slice(0,8).join(' ').match(/Air\s*Conditioner|Refrigerator|Freezer|Television|Washing\s*Machine|Lamp|Lighting|Electric\s*Fan|Rice\s*Cooker|Microwave/i);
  out.category=cat?cat[0].replace(/\s+/g,' ').replace(/\b\w/g,c=>c.toUpperCase()):'';
  let r;
  r=m(/Brand\s*Name\s*[:;]?\s*([^\n]+)/i); out.brand=r?r[1].trim().toUpperCase():'';
  r=m(/Product\s*Model\s*[:;]?\s*([^\n]+)/i); out.model=r?fix0(r[1].replace(/\s+/g,'')).toUpperCase():'';
  r=m(/Issuance\s*Year[^:\n]*[:;]?\s*([0-9OoSsZz]{4})/i); out.year=r?r[1].replace(/[Oo]/g,'0').replace(/[Ss]/g,'5').replace(/[Zz]/g,'2'):'';
  // may label na malayo ang taon (nasa kanang column / ibang linya)
  if(!/^20[12]\d$/.test(out.year)){r=all.match(/Issu\w*\s*Year[\s\S]{0,90}?\b(20[12]\d)\b/i)||all.match(/Energy\s*Rating\s*[:;]?\s*(20[12]\d)\b/i);out.year=r?r[1]:''}
  r=m(/(Monthly|Annual)\s*Energy\s*Consumption[^:\n]*[:;]?\s*([\d.,]+)/i); out.kwh=r?num(r[2]):''; out.kwhBasis=r?r[1]:'';
  r=m(/((?:Cooling|Heating|Storage|Rated)?\s*Capacity)\s*\(([^)]+)\)\s*[:;]?\s*([\d.,]+)/i); out.capacity=r?num(r[3]):''; out.capacityUnit=r?r[2].trim():'';
  r=m(/Refrigerant\s*[:;]?\s*([^\n]+)/i); out.refrigerant=r?r[1].trim():'';
  r=m(/Installation\s*Type\s*[:;]?\s*([^\n]+)/i); out.installType=r?r[1].trim():'';
  r=m(/Power\s*Input\s*\(?W\)?\s*[:;]?\s*([\d.,]+)/i); out.power=r?num(r[1]):'';
  r=fix0(all).match(/C\s*N\s*[:;]?\s*([A-Z]{2,5})\s*-?\s*(\d{3,4})\s*-?\s*((?:20\d\d\s*-?\s*)?\d{4,7})/i); out.cn=r?`${r[1].toUpperCase()}-${r[2]}-${r[3].replace(/\s+/g,'')}`:'';
  // rating mula sa text (backup lang)
  out.rating='';
  const i=L.findIndex(x=>/Efficiency\s*(Rating|Factor|Value|Ratio|Index)|Energy\s*Efficiency/i.test(x));
  out.ratingLabel='';if(i>=0){const lm=L[i].match(/Energy\s*Efficiency\s*(Rating|Factor|Value|Ratio|Index)/i);out.ratingLabel=lm?'Energy Efficiency '+lm[1][0].toUpperCase()+lm[1].slice(1).toLowerCase():'Energy Efficiency Rating'}
  if(i>=0){
    for(let k=i;k<Math.min(i+4,L.length);k++){
      let s=L[k]; if(k===i) s=s.split(/[:;]/).slice(1).join(' ');
      s=s.split(/under|stand/i)[0];
      const v=toRating(fix0(s));
      if(v!==''){out.rating=v;break;}
    }
  }
  return out;
}

/* ---------- Uri ng produkto: Air Conditioner lang ang tinatanggap ---------- */
// Prefix ng CN / QR: ACU = aircon. REF/REFF = ref, TVS = TV, CWM/CMW = washing, atbp.
function productKind(o){
  const pre=s=>{const m=String(s||'').toUpperCase().match(/(?:^|[\/:\s-])(ACU|ACL|AC|REFF?|RF|TVS?|CWM|CMW|WM|FRZ|LMP|FAN|MWO|RCK)(?=-\d)/);return m?m[1]:''};
  const p=pre(o.cn)||pre(o.qr);
  if(p) return /^AC/.test(p)?'Air Conditioner':/^(REF|RF|FRZ)/.test(p)?'Refrigerator':/^TV/.test(p)?'Television':/^(CWM|CMW|WM)/.test(p)?'Washing Machine':'Hindi aircon ('+p+')';
  const t=String(o.text||'')+' '+String(o.category||'');
  // Unahin ang hindi-aircon (may "Refrigerant" din ang ref, kaya hindi iyon basehan ng aircon)
  if(/Refrigerating|Refrigerator|Freezer|Fresh\s*Food|Coldness|Volume\s*\(\s*L|Two[\s-]*Door|Frost[\s-]*Free/i.test(t)) return 'Refrigerator';
  if(/Tele\s*vision|Screen\s*Size|Luminous|Diagonal/i.test(t)) return 'Television';
  if(/Washing|Wash\s*Capacity|Clothes/i.test(t)) return 'Washing Machine';
  if(/Air\s*-?\s*Cond|Aircon|Cooling\s*Capacity|Split\s*Type|Window\s*Type|Wall\s*Mounted|Floor\s*Mounted/i.test(t)) return 'Air Conditioner';
  return '';
}
// Taon mula sa QR / CN (hal. ACU-0015-2026-000157) — mas sigurado kaysa sa OCR
function yearFromCode(s){const m=String(s||'').match(/[A-Z]{2,5}-\d{3,4}-(20\d\d)-\d{3,7}/i);return m?m[1]:''}

/* ---------- Image helpers (walang ctx.filter para gumana rin sa iPhone) ---------- */
function canvasOf(img,maxW){const s=Math.min(1,maxW/img.naturalWidth);const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*s);c.height=Math.round(img.naturalHeight*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c}
function readQR(img){for(const w of [1000,1500,700]){const c=canvasOf(img,w),d=c.getContext('2d').getImageData(0,0,c.width,c.height);const q=jsQR(d.data,d.width,d.height,{inversionAttempts:'attemptBoth'});if(q&&q.data) return q.data}return ''}
function scaled(img,W){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,s=W/iw,c=document.createElement('canvas');c.width=Math.round(iw*s);c.height=Math.round(ih*s);
  const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(img,0,0,c.width,c.height);return c}
function channelCanvas(src,mode){ // mode 'gray' | 'blue'
  const w=src.width,h=src.height,d=src.getContext('2d').getImageData(0,0,w,h),p=d.data;let mn=255,mx=0;const v=new Uint8ClampedArray(w*h);
  for(let i=0,j=0;i<p.length;i+=4,j++){const t=mode==='blue'?p[i+2]:(0.299*p[i]+0.587*p[i+1]+0.114*p[i+2]);v[j]=t;if(t<mn)mn=t;if(t>mx)mx=t}
  const k=mx>mn?255/(mx-mn):1;for(let i=0,j=0;i<p.length;i+=4,j++){const t=(v[j]-mn)*k;p[i]=p[i+1]=p[i+2]=t;p[i+3]=255}
  const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(d,0,0);c._gray=v.map((t)=>(t-mn)*k);c._w=w;c._h=h;return c}
function otsu(a){const hst=new Array(256).fill(0);for(const v of a)hst[v|0]++;let sum=0;for(let i=0;i<256;i++)sum+=i*hst[i];
  let sB=0,wB=0,best=0,th=127;for(let t=0;t<256;t++){wB+=hst[t];if(!wB)continue;const wF=a.length-wB;if(!wF)break;sB+=t*hst[t];const mB=sB/wB,mF=(sum-sB)/wF,b=wB*wF*(mB-mF)*(mB-mF);if(b>best){best=b;th=t}}return th}
function binCrop(gray,W,x0,y0,x1,y1){ // otsu + dark text on white + white padding
  x0=Math.max(0,x0|0);y0=Math.max(0,y0|0);x1=Math.min(W,x1|0);const H=gray.length/W;y1=Math.min(H,y1|0);const w=x1-x0,h=y1-y0;if(w<20||h<20)return null;
  const a=new Uint8ClampedArray(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)a[y*w+x]=gray[(y0+y)*W+x0+x];
  const t=otsu(a);let dark=0;for(const v of a)if(v<=t)dark++;const inv=dark>a.length/2; // mas marami ang dark = dark background
  const P=30,c=document.createElement('canvas');c.width=w+P*2;c.height=h+P*2;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  const d=x.getImageData(P,P,w,h);for(let i=0;i<a.length;i++){let on=a[i]>t;if(inv)on=!on;const v=on?255:0;d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=v;d.data[i*4+3]=255}
  x.putImageData(d,P,P);return c}
// Gawing EER ang text. Ang EER ng aircon ay laging isang digit bago ang tuldok + 2 decimal (hal. 5.36).
function toRating(t){let d=String(t||'').replace(/,/g,'.').replace(/[^\d.]/g,'');if(!d)return '';
  let m=d.match(/(\d)\.(\d{1,2})(?!.*\d\.\d)/);           // huling "d.dd" — tinatanggal ang sobrang digit sa unahan (15.36 → 5.36)
  let v;
  if(m) v=parseFloat(m[1]+'.'+m[2]);
  else{d=d.replace(/\./g,'');if(d.length<3)return '';d=d.slice(-3);v=parseFloat(d[0]+'.'+d.slice(1))}
  return v>=1&&v<10?+v.toFixed(2):''}
function wordsOf(data){if(data.words&&data.words.length)return data.words;const out=[];(data.blocks||[]).forEach(b=>(b.paragraphs||[]).forEach(p=>(p.lines||[]).forEach(l=>(l.words||[]).forEach(w=>out.push(w)))));return out}
// "under standard test conditions" — nasa kanan ng malaking numero; nagbibigay ng taas at baseline ng numero
function anchorBox(words){
  const off={under:0,standard:150,test:370,conditions:470};
  for(const wd of words){const t=String(wd.text||'').toLowerCase().replace(/[^a-z]/g,'');if(!(t in off))continue;
    const b=wd.bbox,h=b.y1-b.y0;if(h<8)continue;return {left:b.x0-off[t]*h/49,y0:b.y0,y1:b.y1,h}}
  return null}

/* ---------- Ang malaking dilaw na numero (EER) ----------
   Hinahanap ang bawat dilaw na digit na nasa loob ng asul/violet na banner,
   binabasa isa-isa at buo, saka pinagkukumpara. */
// Kapag kulang sa 3 digit ang nakita (kulay-kahel o madilim ang dilaw dahil sa ilaw), uulitin nang mas maluwag ang kulay
function yellowDigits(col){
  let first=null;
  for(const k of [0,1,2]){const r=findDigits(col,k);if(r&&r.n===3&&!r.cut)return r;if(r&&(!first||(r.n===3&&first.n!==3)))first=r}
  return first}
const YELLOW=[(r,g,b)=>r>120&&g>110&&(r+g)/2-b>55&&Math.abs(r-g)<90,
  (r,g,b)=>r>100&&g>75&&(r+g)/2-b>38&&r-g<130&&g-r<60,
  (r,g,b)=>r>80&&g>60&&(r+g)/2-b>12&&r-g<140&&g-r<60];
function findDigits(col,level){
  const W=col.width,H=col.height,p=col.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data,m=new Uint8Array(W*H);
  const isY=YELLOW[level];
  const isB=(r,g,b)=>b>40&&b-r>8&&b-g>5&&r<170;
  for(let i=0,j=0;j<m.length;i+=4,j++) m[j]=isY(p[i],p[i+1],p[i+2])?1:0;
  const lab=new Int32Array(W*H),comps=[],st=[];let n=0;
  for(let s=0;s<m.length;s++){if(!m[s]||lab[s])continue;n++;let x0=1e9,y0=1e9,x1=-1,y1=-1,a=0;st.push(s);lab[s]=n;
    while(st.length){const q=st.pop(),x=q%W,y=(q/W)|0;a++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(const nb of [q-1,q+1,q-W,q+W]){if(nb<0||nb>=m.length||!m[nb]||lab[nb])continue;if(Math.abs((nb%W)-x)>1)continue;lab[nb]=n;st.push(nb)}}
    if(a>15) comps.push({id:n,x0,y0,x1,y1,w:x1-x0+1,h:y1-y0+1,a})}
  // nasa banner ba? (asul/violet ang paligid)
  const inBanner=c=>{const pad=Math.max(3,c.h*0.25|0);let bl=0,tot=0;
    const chk=(x,y)=>{if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*4;tot++;if(isB(p[i],p[i+1],p[i+2]))bl++};
    for(let k=0;k<=12;k++){const x=c.x0+(c.w*k/12|0),y=c.y0+(c.h*k/12|0);chk(x,c.y0-pad);chk(x,c.y1+pad);chk(c.x0-pad,y);chk(c.x1+pad,y)}
    return tot&&bl/tot>0.45};
  // digit: mas mataas kaysa lapad (ang bituin ay halos parisukat kaya hindi kasama)
  const fill=c=>c.a/(c.w*c.h),rat=c=>c.h/c.w;
  const big=comps.filter(c=>c.h>H*0.025&&rat(c)<7&&fill(c)>0.22&&fill(c)<0.85&&(rat(c)>1.02||(rat(c)>0.98&&fill(c)>0.5)));
  if(!big.length) return null;
  // pangkatin ayon sa baseline at taas. Ang numero ay laging nasa itaas ng mga bituin,
  // kaya ang pinakamataas (top) na malaking hanay ang pinipili.
  const groups=[];
  // ang luwag sa baseline ay lumalaki habang lumalayo ang digit (nakatagilid na picture: dati nawawala ang una o huling digit)
  for(const c of big){const g=big.filter(d=>{const dx=Math.abs((d.x0+d.x1)-(c.x0+c.x1))/2;return dx<c.h*3.4&&Math.abs(d.y1-c.y1)<c.h*0.14+dx*0.16&&d.h>c.h*0.75&&d.h<c.h*1.33});
    if(g.length<2||g.length>5)continue;const h=Math.max(...g.map(d=>d.h)),y=Math.min(...g.map(d=>d.y0));
    groups.push({g,h,y,ban:g.some(inBanner)})}
  if(!groups.length) return null;
  const maxH=Math.max(...groups.map(x=>x.h));
  const ok=groups.filter(x=>x.h>=maxH*0.6).sort((a,b)=>(b.ban-a.ban)||((Math.abs(a.y-b.y)<maxH*0.6)?(b.g.length-a.g.length)||(a.y-b.y):(a.y-b.y)));
  const bestG=ok[0].g;
  const mh=Math.max(...bestG.map(c=>c.h));
  let dig=bestG.slice().sort((a,b)=>a.x0-b.x0);
  // pagsamahin ang digit na nahati (glare) — magkapatong ang x
  const merged=[];for(const c of dig){const l=merged[merged.length-1];if(l&&c.x0<=l.x1-2){l.x0=Math.min(l.x0,c.x0);l.x1=Math.max(l.x1,c.x1);l.y0=Math.min(l.y0,c.y0);l.y1=Math.max(l.y1,c.y1);l.w=l.x1-l.x0+1;l.h=l.y1-l.y0+1;l.ids.push(c.id)}else merged.push({...c,ids:[c.id]})}
  dig=merged;
  // hatiin ang magkadikit na digit (malapad)
  const ws=dig.map(c=>c.w).sort((a,b)=>a-b),medW=Math.max(ws[ws.length>>1],mh*0.45),parts=[];
  for(const c of dig){const k=c.w>1.45*medW?Math.round(c.w/(medW*0.95)):1;for(let i=0;i<k;i++){const x0=c.x0+Math.round(c.w*i/k),x1=c.x0+Math.round(c.w*(i+1)/k)-1;parts.push({...c,x0,x1,w:x1-x0+1,split:k>1})}}
  dig=parts.filter(c=>c.x0>=dig[0].x0);
  // panatilihin ang magkakatabing digit lang (hindi masyadong malayo)
  const keep=[dig[0]];for(let i=1;i<dig.length;i++){if(dig[i].x0-keep[keep.length-1].x1>mh*1.1)break;keep.push(dig[i])}
  dig=keep;if(dig.length<2||dig.length>4) return null;
  // tuldok: maliit na dilaw sa baseline, nasa pagitan ng mga digit
  let dot=-1;const by=Math.max(...dig.map(c=>c.y1));
  for(const c of comps){if(c.h>mh*0.38||c.h<mh*0.07||c.w>mh*0.45||Math.abs(c.y1-by)>mh*0.2)continue;
    const k=dig.findIndex(d=>d.x0>c.x0);if(k>0&&c.x0>dig[k-1].x1-2){dot=k;break}}
  const X0=dig[0].x0,X1=dig[dig.length-1].x1,Y0=Math.min(...dig.map(c=>c.y0)),Y1=by;
  const draw=(x0,y0,x1,y1,P,only)=>{const w=x1-x0+1,h=y1-y0+1,c=document.createElement('canvas');c.width=w+P*2;c.height=h+P*2;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
    const d=x.getImageData(P,P,w,h);for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const s=(y0+yy)*W+x0+xx,o=(yy*w+xx)*4;const on=m[s]&&(!only||only.includes(lab[s]));const v=on?0:255;d.data[o]=d.data[o+1]=d.data[o+2]=v;d.data[o+3]=255}
    x.putImageData(d,P,P);return c};
  const pad=Math.round(mh*0.12);
  // putol sa gilid ng larawan ang una / huling digit → hindi puwedeng "sigurado" (hal. 4.36 na nababasang 1.36)
  return {n:dig.length,dot,mh,cut:X0<=2||X1>=W-3,
    line:draw(Math.max(0,X0-pad),Math.max(0,Y0-pad),Math.min(W-1,X1+pad),Math.min(H-1,Y1+pad),30),
    each:dig.map(c=>draw(Math.max(0,c.x0-2),Math.max(0,c.y0-2),Math.min(W-1,c.x1+2),Math.min(H-1,c.y1+2),Math.round(mh*0.35),c.split?null:c.ids)),
    view:(()=>{const s=document.createElement('canvas'),x0=Math.max(0,X0-pad*2),y0=Math.max(0,Y0-pad*2),x1=Math.min(W,X1+pad*2),y1=Math.min(H,Y1+pad*2);s.width=x1-x0;s.height=y1-y0;s.getContext('2d').drawImage(col,x0,y0,s.width,s.height,0,0,s.width,s.height);return s})()};
}
// Gawing EER ayon sa bilang ng digit at puwesto ng tuldok
function fmtEER(digits,n,dot){digits=String(digits||'').replace(/[^\d]/g,'');if(!digits)return '';
  if(n&&digits.length!==n){if(digits.length===n+1&&digits[0]==='1')digits=digits.slice(1);else return ''}
  const k=dot>0?dot:1;if(k!==1)return '';             // EER ng aircon: 1 digit bago ang tuldok
  return toRating(digits[0]+'.'+digits.slice(1))}
// Basahin ang ilang maliit na larawan sa iisang worker (isang beses lang ang setParameters — mas mabilis)
async function ocrMany(w,canvases,psm){const out=[];if(!canvases.length)return out;
  await w.setParameters({tessedit_char_whitelist:'0123456789.',tessedit_pageseg_mode:String(psm)});
  try{for(const c of canvases) out.push(String((await w.recognize(c)).data.text||'').replace(/[^\d.]/g,''))}
  finally{await w.setParameters({tessedit_char_whitelist:'',tessedit_pageseg_mode:'3'})}
  return out}
// ws = [workerA, workerB]; grayC = gray na bersyon ng col (para hindi na ulitin); img = buong picture (backup)
async function readEER(ws,col,words,texts,img,grayC){
  const [wA,wB]=ws;
  const votes={},add=(v,wt,src)=>{if(v==='')return;const k=(+v).toFixed(2);(votes[k]=votes[k]||{n:0,src:[]}).n+=wt;votes[k].src.push(src)};
  // malaki ang numero kaya sapat ang mas maliit na larawan sa paghahanap (mas mabilis, lalo na sa phone)
  let yd=yellowDigits(scaled(col,Math.min(1000,col.width))),wt=2;
  // kapag mali ang pagputol sa label, buong picture ang hanapan — pero hindi "sigurado" (baka price tag ang mabasa)
  if(!yd&&img){yd=yellowDigits(scaled(img,1000));wt=1}
  let view=yd?yd.view:null;
  if(yd){
    // sabay: buong numero sa worker A, bawat digit sa worker B
    const [[line=''],eachT]=await Promise.all([ocrMany(wA,[yd.line],7),ocrMany(wB||wA,yd.each,10)]);
    add(fmtEER(line.replace(/\./g,''),yd.n,yd.dot),wt,'line');
    const each=eachT.map(t=>{t=t.replace(/\./g,'');return t.length===1?t:'?'}).join('');
    if(!each.includes('?')) add(fmtEER(each,yd.n,yd.dot),wt,'each');
    else if(line){const l=line.replace(/\./g,'');if(l.length===yd.n){let mix='';for(let i=0;i<yd.n;i++)mix+=each[i]==='?'?l[i]:each[i];add(fmtEER(mix,yd.n,yd.dot),1,'mix')}}
  }
  const agreed=Object.values(votes).some(v=>v.n>=4);   // line + each nagkasundo na — hindi na kailangan ang backup
  // backup: lugar sa kaliwa ng "under standard test conditions"
  if(!agreed) for(const wd of words){const a=wd&&anchorBox(wd);if(!a)continue;
    const g=grayC||channelCanvas(col,'gray'),left=Math.max(0,a.left),x0=Math.max(0,left-a.h*14);
    const c=binCrop(g._gray,g._w,x0,a.y0-a.h*5,left,a.y1+a.h*0.6);
    if(c){if(!view){view=document.createElement('canvas');view.width=c.width;view.height=c.height;view.getContext('2d').drawImage(c,0,0)}
      add(toRating((await ocrMany(wA,[c],7))[0]),1,'anchor')}
    break}
  for(const t of texts) add(t,0.5,'text');
  const best=Object.entries(votes).sort((a,b)=>b[1].n-a[1].n);
  if(!best.length) return {rating:'',sure:false,view,votes};
  const [v,info]=best[0],second=best[1]?best[1][1].n:0;
  // sigurado lang kapag nagkasundo (hal. line + each) AT kumpleto ang 3 digit (d.dd) — kapag 2 digit lang, may nalaktawan
  const sure=info.n>=3&&info.n-second>=2&&!!yd&&yd.n===3&&!yd.cut;
  return {rating:+v,sure,view,votes}}

/* Patagilid o baligtad ang picture? Ang asul na banner ay dapat nasa ITAAS ng dilaw na kahon — iikutin kapag hindi */
function upright(img){
  const sm=scaled(img,300),w=sm.width,h=sm.height,p=sm.getContext('2d').getImageData(0,0,w,h).data;let bx=0,by=0,bn=0,yx=0,yy=0,yn=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,r=p[i],g=p[i+1],b=p[i+2];
    if(b>70&&b-r>45&&b-g>35){bx+=x;by+=y;bn++}else if(r>140&&g>110&&(r+g)/2-b>60){yx+=x;yy+=y;yn++}}
  if(bn<w*h*0.02||yn<w*h*0.02) return img;
  const dx=yx/yn-bx/bn,dy=yy/yn-by/bn,m=Math.max(w,h);let rot=0;
  if(Math.abs(dx)>1.8*Math.abs(dy)&&Math.abs(dx)>m*0.12) rot=dx>0?1:3;      // asul sa kaliwa → ikot pakanan
  else if(dy<0&&-dy>1.8*Math.abs(dx)&&-dy>m*0.15) rot=2;
  if(!rot) return img;
  const d=yellowDigits(labelCanvas(img,1000));if(d&&d.n===3) return img;      // nababasa na nang tuwid — huwag ikutin
  const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,c=document.createElement('canvas');c.width=rot%2?ih:iw;c.height=rot%2?iw:ih;
  const x=c.getContext('2d');x.translate(c.width/2,c.height/2);x.rotate(rot*Math.PI/2);x.drawImage(img,-iw/2,-ih/2);return c}

/* Hanapin ang mismong label sa picture (asul na itaas + dilaw na ibaba) para iyon lang ang basahin */
function labelCanvas(img,W){
  const sm=scaled(img,400),w=sm.width,h=sm.height,p=sm.getContext('2d').getImageData(0,0,w,h).data,xs=[],ys=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,r=p[i],g=p[i+1],b=p[i+2];
    if((b>110&&r<90&&g<100&&b-r>50)||(r>150&&g>150&&b<120)){xs.push(x);ys.push(y)}}
  const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;let sx=0,sy=0,sw=iw,sh=ih;
  if(xs.length>500){xs.sort((a,b)=>a-b);ys.sort((a,b)=>a-b);const q=(a,f)=>a[Math.floor((a.length-1)*f)],k=iw/w,pad=Math.max(16,(q(xs,.995)-q(xs,.005))*0.1);
    const x0=Math.max(0,(q(xs,.005)-pad)*k),x1=Math.min(iw,(q(xs,.995)+pad)*k),y0=Math.max(0,(q(ys,.005)-pad)*k),y1=Math.min(ih,(q(ys,.995)+pad)*k);
    if(x1-x0>iw*0.25&&y1-y0>ih*0.2){sx=x0;sy=y0;sw=x1-x0;sh=y1-y0}}
  const c=document.createElement('canvas'),s=W/sw;c.width=Math.round(sw*s);c.height=Math.round(sh*s);
  const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);return c}

// qr: text ng QR, o function na tatawagin HABANG nagbabasa ang OCR (hal. basahin ang QR at ihanda ang photo) — sabay para mas mabilis
async function analyze(photo,onProg,qr){
  const img=upright(photo);
  const col=labelCanvas(img,1400),grayC=channelCanvas(col,'gray'),blueC=channelCanvas(col,'blue');
  const [wA,wB]=await getWorkers();prog={a:0,b:0};progCb=onProg;
  const pending=Promise.all([wA.recognize(grayC),wB.recognize(blueC)]);   // tumatakbo sa web worker
  if(typeof qr==='function'){await new Promise(r=>setTimeout(r,0));qr=qr()||''}
  const [r1,r2]=await pending;progCb=null;
  const a=parseLabel(r1.data.text),b=parseLabel(r2.data.text),p={};
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])) p[k]=(a[k]!==''&&a[k]!=null)?a[k]:b[k];
  // piliin ang mas malinis na model (kaunting kakaibang simbolo, tamang haba)
  const bad=m=>m?(String(m).match(/[^A-Z0-9\/\-]/g)||[]).length*3+Math.abs(String(m).replace(/[^A-Z0-9]/g,'').length-14)*0.2:99;
  p.model=[b.model,a.model].filter(Boolean).sort((x,y)=>bad(x)-bad(y))[0]||'';
  p.model=String(p.model).replace(/[^A-Z0-9\/\-.+]/g,'');
  // EER
  const e=await readEER([wA,wB],col,[wordsOf(r1.data),wordsOf(r2.data)],[a.rating,b.rating],img,grayC);
  p.rating=e.rating;p.ratingSure=e.sure;p.ratingView=e.view;p._votes=e.votes;
  // Taon: kapag may taon sa QR/CN (hal. ACU-0015-2025-…), iyon ang masusunod
  const cy=yearFromCode(qr)||yearFromCode(p.cn);
  if(cy){p.yearFromCode=cy;p.year=cy;p.yearSure=true}
  else if(a.year&&b.year&&a.year!==b.year){p.yearConflict=[a.year,b.year];p.year=[a.year,b.year].find(y=>y!==REQUIRED_YEAR)||p.year;p.yearSure=false}
  else p.yearSure=!!(a.year&&a.year===b.year);
  // Uri ng produkto
  const text=r1.data.text+'\n'+r2.data.text;
  p.kind=productKind({cn:p.cn,qr,text,category:p.category});
  if(p.kind==='Air Conditioner') p.category='Air Conditioner';
  return p}

let workers=null,prog={a:0,b:0},progCb=null;
function getWorkers(){
  if(!workers){const mk=k=>Tesseract.createWorker('eng',1,{logger:m=>{if(m.status==='recognizing text'&&progCb){prog[k]=m.progress;progCb(Math.round((prog.a+prog.b)/2*100))}}});
    workers=Promise.all([mk('a'),mk('b')]).catch(e=>{workers=null;throw e})}
  return workers}
