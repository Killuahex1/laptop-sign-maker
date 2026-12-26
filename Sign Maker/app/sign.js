// Draws the sign. The same code draws the preview (Preview) and the PowerPoint slide (pptxgenjs), so they match.
const Y='FFB000',K='0A0A0A',R='C00000',B='0B2F7A',W='FFFFFF',G='BFBFBF';

const QR_LINK='https://realapp.ext.hp.com/Redemption/sg/Customer/Index';   // what images.js "qr" opens
const meter=document.createElement('canvas').getContext('2d');
// How many lines the text takes at this size, wrapped to `width` inches
function wrapCount(text,pt,width,bold){
  meter.font=`${bold?'bold ':''}${pt*10}px Calibri, Carlito, sans-serif`;
  const max=width*72*10*.985; let n=1,line='';
  for(const word of text.split(' ')){
    const t=line?line+' '+word:word;
    if(line&&meter.measureText(t).width>max){n++;line=word}else line=t;
  }
  return n;
}
const LINE=1.22/72; // inches of height per point of text
// Largest size (down to `min`) at which the lines fit the box. From `low.y` down, lines must also stay left of the price.
function fit(lines,pt,w,h,{min=8,indent=0,bold=false,low}={}){
  for(;pt>min;pt-=.5){
    const iw=w-indent*pt/72; let y=0,ok=true;
    for(const t of lines){
      const rows=wrapCount(t,pt,iw,bold); y+=rows*pt*LINE;
      if(low&&y>low.y&&wrapCount(t,pt,low.w-indent*pt/72,bold)>1)ok=false;
    }
    if(ok&&y<=h)return pt;
  }
  return min;
}

// Width in inches of the widest line, as wrapped to `width`
function widest(lines,pt,width,bold){
  meter.font=`${bold?'bold ':''}${pt*10}px Calibri, Carlito, sans-serif`;
  return Math.min(width,Math.max(0,...lines.map(t=>meter.measureText(t).width/720)));
}

// d.fill: use up empty space. No add-ons: the sign takes the full width. Few add-ons: they grow or spread out.
// No gift steps to explain: the footer shrinks. Gaps between specs and price: the laptop's photo.
function drawSign(s,d){
  const box=(x,y,w,h,f,line)=>s.addShape('rect',{x,y,w,h,fill:{color:f},line:line?{color:line,width:.75}:{type:'none'}});
  const T=(t,x,y,w,h,o={})=>s.addText(t,{x,y,w,h,isTextBox:true,margin:0,fontSize:12,color:K,valign:'middle',...o});
  const run=a=>a.map(([text,o],i)=>({text,options:{...o,breakLine:i<a.length-1}}));
  const wide=d.fill&&!d.addons.length, MW=wide?12:9.35, k=MW/9.35;           // main area width
  const steps=!d.valueClub&&d.foot.lines.length>0, FY=d.fill&&!d.valueClub&&!steps?6.75:6; // footer top
  // Top bar
  box(0,0,5.45*k,.62,Y);box(5.45*k,0,1.85*k,.62,K);box(7.3*k,0,2.05*k,.62,R);
  const head='MODEL SERIES: '+d.series;
  T(head,.15,0,5.45*k-.25,.62,{fontSize:fit([head],20,5.45*k-.25,.45,{bold:true,min:11}),bold:true});
  T(run([['TYPE:',{color:W}],[d.type,{color:'FFE000'}]]),5.45*k,0,1.85*k,.62,{fontSize:fit([d.type],15,1.75*k,.3,{bold:true}),bold:true,align:'center'});
  T(run([['PROMOTION VALID:'],[d.promo]]),7.3*k,0,2.05*k,.62,{fontSize:15,bold:true,align:'center',color:W});
  // Add-ons
  if(!wide){
    box(9.35,0,2.65,.62,B);
    if(d.addons.length)T(d.addTitle,9.35,0,2.65,.62,{fontSize:16,bold:true,align:'center',color:W});
    s.addShape('line',{x:9.35,y:.62,w:0,h:6.88,line:{color:B,width:1.5}});
  }
  const na=d.addons.length, pitch=d.fill&&na?6.78/na:1.12, stack=d.fill&&na<=3;
  d.addons.forEach((a,i)=>{
    const y=.67+i*pitch;
    const t=a.name.map(n=>({text:n,options:{breakLine:true}}));
    t.push({text:a.tag+a.price,options:{bold:true,color:R,breakLine:!a.up&&!!a.more.length}});
    if(a.up)t.push({text:' | UP: '+a.up,options:{bold:true,breakLine:!!a.more.length}});
    a.more.forEach((m,j)=>t.push({text:m,options:{bold:true,color:R,breakLine:j<a.more.length-1}}));
    const lines=[...a.name,a.tag+a.price+(a.up?' | UP: '+a.up:''),...a.more];
    if(stack){
      const z=fit(lines,14,2.4,1.25,{bold:true}),th=lines.length*z*LINE+.05,ih=Math.min(2.1,pitch-th-.3),top=y+(pitch-ih-th-.08)/2;
      if(a.img)s.addImage({data:a.img,x:10.675-ih*.42,y:top,w:ih*.84,h:ih,altText:a.name.join(' ')});
      T(t,9.45,top+ih+.08,2.45,th,{fontSize:z,align:'center'});
    }else{
      const m=y+(pitch-1.12)/2;
      if(a.img)s.addImage({data:a.img,x:9.45,y:m+.09,w:.78,h:.93,altText:a.name.join(' ')});
      T(t,10.3,m+.05,1.65,1.05,{fontSize:fit(lines,10.5,1.62,1.02,{min:7.5,bold:true})});
    }
  });
  // Laptops
  const n=d.cells.length, one=n===1, four=n===4, more=FY-6;
  const L={1:{m:32,mh:.65,s:21,sh:3.9+more,l:22,pr:30,fh:.6,fw:1.1,f:18},2:{m:22,mh:.45,s:14.5,sh:3.1+more,l:17,pr:27,fh:.5,fw:.9,f:14},
    3:{m:17,mh:.4,s:13,sh:3.15+more,l:14,pr:19,fh:.5,fw:.7,f:12},4:{m:15,mh:.3,s:11,sh:1.93+more/2,l:11.5,pr:20,fh:.32,fw:.65,f:10.5}}[n];
  const w=four||n===2?MW/2:MW/n, h=(FY-.62)/(four?2:1);
  // One text size for all laptops, set by the fullest one
  const pt=Math.min(...d.cells.map(c=>fit([...c.specs,...c.good],L.s*(d.fill?Math.max(k,1+more/4):1),four?2.85*k:w-.22,L.sh,{indent:.9,min:8,low:one?{y:FY-2-(.72+L.mh),w:MW-4.75*k}:null})));
  d.cells.forEach((c,i)=>{
    const x=(four?i%2:i)*w,y=.62+(four?Math.floor(i/2)*h:0),tw=w-.22,fy=y+h-L.fh,name='MODEL: '+c.model;
    const mpt=fit([name],L.m*k,tw,L.mh,{bold:true,min:9});
    T(name,x+.12,y+.06,tw,L.mh,{fontSize:mpt,bold:true});
    // Price
    const P=one?{x:x+w-4.5*k,y:FY-2,w:4.4*k,h:1.3,a:'right'}:four?{x:x+w-1.675*k,y:y+.6,w:1.58*k,h:1.4,a:'right'}:{x:x+.1,y:FY-1.65,w:w-.2,h:1.1,a:n===2?'right':'center'};
    const big=four||!c.plus?[[c.price,L.pr]]:[[c.price+' '+c.plus,L.pr]];
    if(four&&c.plus)big.push([c.plus,L.l]);
    const rows=[...(c.label?[[c.label,L.l]]:[]),...big].map(([t,z])=>[t,{fontSize:fit([t],z*k,P.w,.6,{bold:true}),color:R,bold:true}]);
    if(c.up)rows.push(['UP: '+c.up,{fontSize:L.l*k,bold:true}]);
    const ph=rows.reduce((t,a)=>t+a[1].fontSize*LINE,0),pw=Math.max(...rows.map(a=>widest([a[0]],a[1].fontSize,P.w,true)));
    if(d.fill&&four){P.h=ph+.06;P.y=fy-P.h-.06}
    else if(ph+.06>P.h){P.h=ph+.06;P.y=Math.min(P.y,fy-P.h-.04)}
    const ptop=P.y+(P.h-ph)/2;
    // Specs
    const lines=[...c.specs,...c.good],sy=y+.1+L.mh;
    let sw=four?2.85*k:tw;
    const iw=pt*.9/72,right=lines.length?widest(lines,pt,sw-iw,true)+iw:0;
    const bottom=sy+lines.reduce((t,l)=>t+wrapCount(l,pt,sw-iw,true),0)*pt*LINE;
    // Photo in the largest gap: beside the specs above the price, or below the specs
    let shot=null;
    if(d.fill&&c.photo&&lines.length){
      const [,pw0,ph0]=c.photo, gx=x+.12+right+.25, beside=widest([name],mpt,tw,true)+x+.3<gx;
      const gaps=[{x:gx,y:beside?y+.12:sy+.05,r:x+w-.15,b:ptop-.08}];
      if(!four)gaps.push({x:x+.15,y:bottom+.12,r:P.a==='right'?x+w-.1-pw-.2:x+w-.15,b:P.a==='right'?fy-.1:ptop-.08});
      for(const g of gaps){const gw=g.r-g.x,gh=g.b-g.y,q=Math.min(gw/pw0,gh/ph0),W1=pw0*q,H1=ph0*q;
        if(W1>=.9&&H1>=.6&&(!shot||W1*H1>shot.w*shot.h))shot={x:g.x+(gw-W1)/2,y:g.y+(gh-H1)/2,w:W1,h:H1,side:g===gaps[0]}}
      if(shot&&shot.side)sw=Math.min(sw,right+.2);
    }
    if(lines.length)T(lines.map((t,j)=>({text:t,options:{bullet:{indent:pt*.9},color:j<c.specs.length?K:R,bold:j>=c.specs.length,breakLine:j<lines.length-1}})),x+.12,sy,sw,shot&&!shot.side?Math.min(L.sh,bottom-sy+.05):L.sh,{fontSize:pt,valign:'top'});
    if(shot)s.addImage({data:c.photo[0],x:shot.x,y:shot.y,w:shot.w,h:shot.h,altText:c.model+' photo'});
    T(run(rows),P.x,P.y,P.w,P.h,{align:P.a});
    const fw=w-L.fw-.2;
    box(x,fy,w,L.fh,W,G);box(x,fy,L.fw,L.fh,K);
    T('FREE',x,fy,L.fw,L.fh,{color:W,bold:true,align:'center',fontSize:L.f});
    T(c.free,x+L.fw+.12,fy,fw,L.fh,{fontSize:fit([c.free],L.f,fw,L.fh*.95,{min:8})});
  });
  for(let i=1;i<(four?2:n);i++)s.addShape('line',{x:i*w,y:.62,w:0,h:FY-.62,line:{color:G,width:1}});
  // Footer
  s.addShape('line',{x:0,y:FY,w:MW,h:0,line:{color:G,width:1}});
  const bullets=(t,x,y,bw,bh,o)=>{const z=fit(t,12.5,bw,bh,{indent:1});T(t.map((v,i)=>({text:v,options:{bullet:{indent:12},breakLine:i<t.length-1}})),x,y,bw,bh,{fontSize:z,...o})};
  if(d.valueClub){
    // With a free Microsoft 365, the warranty offer moves left to make room for the redemption QR code
    const q=!!d.foot.qr, bx=q?5*k:5.9*k, bw0=q?MW-1.55-bx:3.45*k;
    s.addImage({data:IMG.logo,x:(q?.12:.2)*k,y:q?6.3:6.235,w:q?1.75:2,h:q?.9:1.03,altText:'ValueClub Extended Warranty'});
    [['1 Year','15%',q?2:2.5],['2 Year','20%',q?3.45:4.15]].forEach(([a,b,x0])=>{
      const x=x0*k;
      s.addText(a,{shape:'roundRect',rectRadius:.08,x:x+.2,y:6.1,w:1.1,h:.34,fill:{color:B},color:'FFE000',bold:true,fontSize:15,align:'center',valign:'middle',margin:0});
      T(b,x,6.47,1.5,.7,{fontSize:28,bold:true,color:R,align:'center'});
      T('of product price',x,7.2,1.5,.24,{color:B,bold:true,align:'center'});
    });
    box(bx,6,bw0,1.5,B);
    bullets(['1-time screen crack replacement','Full replacement of parts and labour','1 to 1 exchange via E-credit (beyond repair)'],bx+.15,6.05,bw0-.25,1.2,{color:W});
    T('Terms & Conditions Apply',bx,7.26,bw0-.15,.2,{color:W,fontSize:9,align:'right'});
    if(q){
      box(MW-1.55,6,1.55,1.5,W);
      s.addImage({data:d.foot.qr,x:MW-1.355,y:6.02,w:1.16,h:1.16,altText:'QR code: redeem Microsoft 365 at '+QR_LINK});
      T(run([['Scan to redeem free'],['Microsoft 365 Personal']]),MW-1.53,7.14,1.51,.33,{fontSize:9.5,bold:true,align:'center',color:B});
    }
  }else{
    box(0,FY,MW,7.5-FY,B);
    if(steps){
      T(d.foot.title,.25,6.1,MW-1.9,.38,{fontSize:18,bold:true,color:'FFE000'});bullets(d.foot.lines,.25,6.5,MW-1.9,.72,{color:W});
      s.addImage({data:d.foot.qr,x:MW-1.45,y:6.1,w:1.3,h:1.3,altText:'QR code: redeem Microsoft 365 at '+QR_LINK});
    }
    else T(d.foot.title,.25,FY+(7.5-FY)/2-.35,MW-.5,.6,{fontSize:FY>6?22:26,bold:true,color:'FFE000',align:'center'});
    T(d.foot.small,.25,7.26,MW-(steps?1.9:.5),.2,{color:W,fontSize:9,align:steps?'left':'right'});
  }
}

// Stands in for a pptxgenjs slide, 100 px to the inch
class Preview{
  constructor(el){this.el=el;el.textContent=''}
  put(o,tag='div'){const e=document.createElement(tag);Object.assign(e.style,{left:o.x*100+'px',top:o.y*100+'px',width:o.w*100+'px',height:o.h*100+'px'});this.el.append(e);return e}
  addShape(kind,o){const e=this.put(o);if(kind==='line'){e.style[o.w?'borderTop':'borderLeft']=`${o.line.width*1.4}px solid #${o.line.color}`;return}
    e.style.background='#'+o.fill.color;if(o.line.color)e.style.border=`1px solid #${o.line.color}`}
  addImage(o){const e=this.put(o,'img');e.src=o.data;e.alt=o.altText}
  addText(t,o){
    const px=100/72,e=this.put(o),inner=document.createElement('div');
    Object.assign(e.style,{display:'flex',alignItems:o.valign==='top'?'flex-start':'center',color:'#'+o.color,fontWeight:o.bold?700:400,fontSize:o.fontSize*px+'px',textAlign:o.align||'left'});
    if(o.fill){e.style.background='#'+o.fill.color;e.style.borderRadius=o.rectRadius*100+'px'}
    inner.style.width='100%';e.append(inner);
    let p=null;
    for(const r of typeof t==='string'?[{text:t,options:{}}]:t){
      const q=r.options;
      if(!p){p=document.createElement('div');inner.append(p);if(q.bullet)Object.assign(p.style,{paddingLeft:q.bullet.indent*px+'px',textIndent:-q.bullet.indent*px+'px'})}
      if(q.bullet){const b=document.createElement('span');b.textContent='•';Object.assign(b.style,{display:'inline-block',width:q.bullet.indent*px+'px',textIndent:0,color:'#'+(q.color||o.color)});p.append(b)}
      const x=document.createElement('span');x.textContent=r.text;if(q.color)x.style.color='#'+q.color;if(q.bold)x.style.fontWeight=700;if(q.fontSize)x.style.fontSize=q.fontSize*px+'px';p.append(x);
      if(q.breakLine)p=null;
    }
  }
}
