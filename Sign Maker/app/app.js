const $=s=>document.querySelector(s), LIVE=window.LIVE||{};
// Always Singapore's date (UTC+8), whatever the laptop's time zone is
const today=()=>new Date(Date.now()+288e5).toISOString().slice(0,10);
const SAVED='2026-12-25';   // when the prices in data.js and below were checked
const dmy=s=>s?s.split('-').reverse().join('/'):'';
const money=v=>{const n=parseFloat(String(v).replace(/[$,\s]/g,''));return !(n>0)?'':'$'+(Number.isInteger(n)?n:n.toFixed(2))};
const GIFT_ENDS='2026-12-31';   // HP Microsoft 365 Personal redemption flyer
// Gain City's TPM Opening Sale (14 Dec 2026 - 3 Jan 2027). Terms: HP laptops take part; Gain City online store only
const SALE={ends:'2027-01-03',text:'+ 12% Off'};
const GIFT='Redeem Microsoft 365 Personal';
const gcSearch=q=>'https://www.gaincity.com/catalogsearch/result/?q='+encodeURIComponent(q);

const item=(id,img,name,price,up,more=[])=>({id,img,name,price,up,more,on:true});
const SHOPS={
  challenger:{name:'Challenger',field:'challenger',plus:'+ 2% Cashback',label:'Promo Price:',addTitle:'Purchase with Purchase:',tag:'PWP: ',valueClub:true,
    note:'Prices are from online.challenger.sg. In-store offers can differ.',
    link:l=>(liveOf(l.model)||l.challenger)?'https://online.challenger.sg/products/'+(liveOf(l.model)||l.challenger)[3]:'https://online.challenger.sg/search?q='+l.model,
    addons:[item('norton-360-premium-100gb-1-user-2-device-12mth-21392006','norton',['Norton 360 Premium','100GB (1 User 2 Devices)'],39,79,['PWP 2 Year: $74.10','PWP 4 Year: $148.20']),
      item('microsoft-office-home-2024','home',['Microsoft Office','Home 2024 (1 Device)'],260,275),item('microsoft-office-home-and-business-2024','biz',['Microsoft Office Home &','Business 2024 (1 Device)'],359,379),
      item('microsoft-office-365-personal-one-year-subscription-digital-download','pers',['Microsoft 365 Personal','(1 User) Subscription'],145,154.9),item('microsoft-office-365-family-one-year-subscription-digital-download','fam',['Microsoft 365 Family','(6 Users) Subscription'],178,189.9),
      item('logitech-mx-anywhere-2s-wireless-mouse-graphite-910-007226','mouse',['Logitech MX Anywhere','2S Wireless Mouse'],53,129)]},
  harvey:{name:'Harvey Norman',field:null,plus:'',label:'Promo Price:',addTitle:'Add-on Products:',tag:'Price: ',
    note:'Harvey Norman blocks lookup, so there are no prices here. Type them from the shop tag, and tick only the add-ons your store carries.',
    link:l=>'https://www.harveynorman.com.sg/index.php?dispatch=products.search&q='+l.model,
    addons:[item('norton','norton',['Norton 360 Premium','100GB (1 User 2 Devices)'],'',''),item('home','home',['Microsoft Office','Home 2024 (1 Device)'],'',''),
      item('biz','biz',['Microsoft Office Home &','Business 2024 (1 Device)'],'',''),item('pers','pers',['Microsoft 365 Personal','(1 User) Subscription'],'',''),
      item('fam','fam',['Microsoft 365 Family','(6 Users) Subscription'],'',''),item('mouse','mouse3s',['Logitech MX Anywhere','3S Wireless Mouse'],'','')].map(a=>({...a,on:false}))},
  gaincity:{name:'Gain City',field:'gaincity',plus:'',label:'Promo Price:',addTitle:'Add-on Products:',tag:'Price: ',
    note:'Gain City does not sell Norton or any antivirus online, so it is left out. The MX Anywhere 2S is replaced by the 3S, the closest it sells.',
    link:l=>l.gaincity?l.gaincity[2]:gcSearch(l.part),
    addons:[item('EP2-06810','home',['Microsoft Office','Home 2024 (1 Device)'],257,275),item('EP2-06629','biz',['Microsoft Office Home &','Business 2024 (1 Device)'],359,379),
      item('EP2-32408-PWP','pers',['Microsoft 365 Personal','(1 User) Subscription'],154.99,''),item('EP2-36888','fam',['Microsoft 365 Family','(6 Users) Subscription'],189.99,''),
      item('910-006932','mouse3s',['Logitech MX Anywhere','3S Wireless Mouse'],102,139)]},
};
// Today's prices for the chosen shop, when the app was started with Sign Maker.cmd and the shop answered
const when=k=>LIVE.stamp&&LIVE.stamp[k]||{date:LIVE.date,time:LIVE.time,full:LIVE.full};
const liveShop=()=>when(S.shop).date===today()&&LIVE[S.shop]||null;
// Every looked-up price ends with the day it was seen. The last one found is kept for days when a lookup fails
const dateOf=v=>/^\d{4}-\d\d-\d\d$/.test(v[v.length-1])?v[v.length-1]:SAVED;
const lastOf=code=>{const p=LIVE[S.shop],v=p&&(p[code.toUpperCase()]||p[code]);return v&&dateOf(v)>=SAVED?v:null};
const liveOf=code=>{const v=lastOf(code);return v&&dateOf(v)===today()?v:null};
const priceOf=l=>lastOf(l.part)||lastOf(l.model)||l[shop().field]||null;

const S={shop:'challenger',cells:[blank()],series:null,type:null,promo:GIFT_ENDS,addons:[],addChecked:false,fill:true,sale:false};
// The 12% can go on a laptop only if Gain City sells it online, and today's lookup (if there is one) still shows the offer on it
const saleOn=()=>S.shop==='gaincity'&&S.sale&&today()<=SALE.ends;
const inSale=l=>{const p=l&&priceOf(l);return !!p&&!(p.length>4&&!p[3])};
// Challenger lets any web page read its product lists, but only a few requests at a time: laptops first, then add-ons
const WEB=location.protocol.startsWith('http');
let loading=false;
async function loadChallenger(){
  // One full lookup per Singapore day, kept in this browser. A lookup that stopped halfway is tried again next time
  const use=(prices,stamp)=>{LIVE.challenger=prices;LIVE.stamp={gaincity:when('gaincity'),challenger:stamp}};
  try{const k=JSON.parse(localStorage.getItem('prices-challenger'));if(k&&k.stamp&&k.prices)use(k.prices,k.stamp)}catch{}
  if(!LIVE.challenger||when('challenger').date!==today()||!when('challenger').full){
    loading=true;build();
    let full=true;const prices={},keep=new Set([...LAPTOPS.map(l=>l.model.toUpperCase()),...SHOPS.challenger.addons.map(a=>a.id)]);
    try{for(const c of['hp','norton','microsoft','logitech']){
      const r=await fetch(`https://online.challenger.sg/collections/${c}/products.json?limit=250`);if(!r.ok){full=false;break}
      const list=(await r.json()).products;if(!list.length)full=false;
      for(const p of list){const v=p.variants[0],m=p.title.match(/\b\d\d-[a-z]{2}\d{4}[a-z]{1,2}\b/i),key=m?m[0].toUpperCase():p.handle;
        if(keep.has(key))prices[key]=[+v.price,Math.max(+v.compare_at_price||0,+v.price),!!v.available,p.handle,today()]}
    }}catch{full=false}
    loading=false;
    if(Object.keys(prices).length){const stamp={date:today(),time:new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Singapore'}),full};use({...LIVE.challenger,...prices},stamp);
      try{localStorage.setItem('prices-challenger',JSON.stringify({stamp,prices:LIVE.challenger}))}catch{}}
  }
  // Fill in what the promoter has not changed
  if(S.shop==='challenger'){
    S.cells.forEach(c=>{if(c.l&&!c.touched)setPrice(c)});
    S.addons.forEach(a=>{const v=lastOf(a.id);if(v&&!a.touched)Object.assign(a,{price:v[0],up:v[1]>v[0]?v[1]:''})});
  }
  if(!document.activeElement||!document.activeElement.matches('input,textarea'))build();else pending=true;
}
// Page left open past midnight: yesterday's prices need today's lookup, and today's tick
let day=today();
addEventListener('focus',()=>{if(day===today())return;day=today();
  S.cells.forEach(c=>{if(!c.l)return;if(c.touched)c.checked=false;else setPrice(c)});S.addChecked=false;build();loadChallenger()});
// Do not redraw the form under someone's typing; wait until they leave the box
let pending=false;
addEventListener('focusout',()=>setTimeout(()=>{if(pending&&!document.activeElement.matches('input,textarea')){pending=false;build()}},150));

function blank(){return{l:null,q:'',specs:'',good:'',label:'',price:'',up:'',free:'',checked:false,src:''}}
const shop=()=>SHOPS[S.shop];

function specsOf(l){
  const [a,px,b]=l.screen, small=S.cells.length>2;
  const scr=small?[a,b].filter(Boolean).join(' '):`${a} (${px})${b?', '+b:''}`;
  return [small?l.cpu.replace('14th Gen ',''):l.cpu,l.ram+' | '+l.disk,'Windows 11 '+(l.os==='Pro'||l.model.startsWith('16-BK')?'Pro':'Home'),l.gpu,scr,...(l.war||[])].join('\n');
}
function setPrice(c){
  const l=c.l,f=shop().field; c.price=c.up=c.src='';c.checked=false; if(!l)return;
  const p=f&&priceOf(l);
  if(p){c.price=p[0];c.up=p[1]>p[0]?p[1]:'';c.checked=!!(liveOf(l.part)||liveOf(l.model));c.src=c.checked?'live':'saved'}
  // "Exclusive" only for the two models Challenger advertises that way
  const only=S.shop==='challenger'&&['D6ZB4PA','D6ZB6PA'].includes(l.part);
  c.label=only?'Challenger Exclusive:':c.up?shop().label:'Price:';
}
function pick(c,l){
  Object.assign(c,{l,touched:false,q:l.model+'  '+l.seriesName.replace(/^HP /,'')+' '+l.colour,specs:specsOf(l),good:l.good.join('\n'),
    free:l.m365&&today()<=GIFT_ENDS?GIFT:'-'});
  setPrice(c);S.series=S.type=null;
}
function setShop(k){
  S.shop=k;S.addChecked=false;
  let kept={};try{kept=JSON.parse(localStorage.getItem('addons-'+k)||'{}')}catch{}
  let live=0;
  S.addons=shop().addons.map(a=>{const v=lastOf(a.id);if(liveOf(a.id))live++;return{...a,...(k==='harvey'?kept[a.id]:{}),...(v?{price:v[0],up:v[1]>v[0]?v[1]:''}:{})}});
  // Challenger's are "with purchase" prices, and two Norton ones are not online, so those are always checked by hand
  if(k==='gaincity'&&live===S.addons.length)S.addChecked=true;
  S.cells.forEach(setPrice);
}
const auto={
  series(){const u=[...new Set(S.cells.filter(c=>c.l).map(c=>c.l.seriesName))];return u.map((s,i)=>i?s.replace(/^HP /,''):s).join(' / ')},
  type(){const u=[...new Set(S.cells.filter(c=>c.l).map(c=>c.l.type))];return u.length===1?u[0]:u.length?(u.length===2?u.join(' & '):'LAPTOPS'):''}
};
const val=k=>S[k]===null?auto[k]():S[k];

function model(){
  const gifts=S.cells.some(c=>/365/.test(c.free)), lines=t=>t.split('\n').map(x=>x.trim()).filter(Boolean);
  return{series:val('series'),type:val('type'),promo:dmy(S.promo),valueClub:shop().valueClub,fill:S.fill,addTitle:shop().addTitle,
    addons:S.addons.filter(a=>a.on).map(a=>({name:a.name,img:IMG[a.img],tag:shop().tag,price:money(a.price)||'$[price]',up:money(a.up),more:a.more})),
    cells:S.cells.map(c=>({model:c.l?c.l.model.toUpperCase():'[choose a laptop]',specs:lines(c.specs),good:lines(c.good),label:c.label,price:money(c.price)||'$[price]',up:money(c.up),plus:saleOn()&&inSale(c.l)?SALE.text:shop().plus,free:c.free||'-',photo:c.l&&PHOTOS[PHOTO_OF[c.l.part]]})),
    foot:gifts?{title:'How to redeem your free Microsoft 365 Personal',qr:IMG.qr,lines:['Scan the QR code, or go to realapp.ext.hp.com/Redemption/sg/Customer/Index and click "Redeem Now"','Submit your product and personal details, then verify with the OTP','Your gift code comes by email. Redeem within 14 days of purchase.'],small:'HP promotion till 31 Dec 2026. Terms and conditions apply.'}
      :{title:'Ask our HP promoter for a demo',lines:[],small:'Terms and conditions apply.'}};
}
function problems(){
  const p=[];
  S.cells.forEach((c,i)=>{const n='Laptop '+(i+1);
    if(!c.l)return p.push(n+': choose a model');
    if(!money(c.price))p.push(n+': type the price');
    else if(money(c.up)&&parseFloat(c.up)<=parseFloat(c.price))p.push(n+': usual price should be higher than the price, or empty');
    if(!c.checked)p.push(n+': check the price, then tick the box');
    if(/365/.test(c.free)&&!c.l.m365)p.push(n+': this model is not on HP\'s Microsoft 365 list');
    else if(/365/.test(c.free)&&today()>GIFT_ENDS)p.push(n+': HP\'s Microsoft 365 offer ended on 31/12/2026');
    else if(/365/.test(c.free)&&S.promo>GIFT_ENDS)p.push(n+': the free Microsoft 365 ends 31/12/2026, before your promo date');
  });
  if(saleOn()&&S.promo>SALE.ends)p.push('Gain City\'s 12% off ends 3/1/2027, before your promo date');
  const ids=S.cells.filter(c=>c.l).map(c=>c.l.part);if(new Set(ids).size<ids.length)p.push('The same laptop is chosen twice');
  if(!S.promo||S.promo<today())p.push('Promo date has passed: set a new one under "Heading and promo date"');
  const on=S.addons.filter(a=>a.on);
  on.filter(a=>!money(a.price)).forEach(a=>p.push('Type a price for '+a.name.join(' ')+', or untick it'));
  if(on.length&&!S.addChecked)p.push('Check the add-on prices, then tick the box');
  return p;
}

// ---------- page ----------
const el=(tag,props={},...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(props))k in e?e[k]=v:e.setAttribute(k,v);e.append(...kids);return e};
function refresh(){
  drawSign(new Preview($('#stage')),model()); scale();
  const p=problems();$('#problems').replaceChildren(...p.map(t=>el('li',{textContent:t})));
  $('#save').disabled=!!p.length;$('#saved').textContent='';
  for(const k of['series','type'])if(document.activeElement!==$('#'+k))$('#'+k).value=val(k);
}
const scale=()=>{$('#stage').style.transform=`scale(${$('#stagewrap').clientWidth/1200})`};
const seg=(box,opts,cur,go)=>$(box).replaceChildren(...opts.map(([v,t])=>{const b=el('button',{type:'button',textContent:t,onclick:()=>go(v)});b.setAttribute('aria-pressed',v===cur);return b}));

function search(q){
  const words=q.toLowerCase().split(/\s+/).filter(Boolean);
  return LAPTOPS.filter(l=>{const t=[l.model,l.part,l.seriesName,l.series,l.colour,l.cpu,l.gpu,l.ram,l.disk,l.type].join(' ').replace(/[®™]/g,'').toLowerCase();return words.every(w=>t.includes(w))});
}
function finder(c,i){
  const inp=el('input',{type:'search',value:c.q,placeholder:'Search model, part number, colour or processor',id:'find'+i,autocomplete:'off'});
  inp.setAttribute('role','combobox');inp.setAttribute('aria-expanded','false');inp.setAttribute('aria-controls','list'+i);
  const list=el('ul',{className:'list',hidden:true,id:'list'+i});list.setAttribute('role','listbox');let at=0,hits=[];
  const show=()=>{hits=search(c.l&&inp.value===c.q?'':inp.value);at=0;paint();list.hidden=false;inp.setAttribute('aria-expanded','true')};
  const paint=()=>{list.replaceChildren(...(hits.length?hits.map((l,j)=>{const li=el('li',{onmousedown:e=>{e.preventDefault();choose(l)}},`${l.model}  ${l.seriesName} ${l.colour}`,el('small',{textContent:`${l.cpu}, ${l.ram}, ${l.disk}`}));li.setAttribute('role','option');li.setAttribute('aria-selected',j===at);return li}):[el('li',{textContent:'No match. Try part of the model code, such as mh0015.'})]));list.children[at]?.scrollIntoView({block:'nearest'})};
  const choose=l=>{pick(c,l);build();document.getElementById('find'+i).blur()};
  inp.onfocus=()=>{inp.select();show()};inp.oninput=show;inp.onblur=()=>{list.hidden=true;inp.value=c.q;inp.setAttribute('aria-expanded','false')};
  inp.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();at=Math.max(0,Math.min(hits.length-1,at+(e.key==='ArrowDown'?1:-1)));paint()}
    else if(e.key==='Enter'&&hits[at]&&!list.hidden){e.preventDefault();choose(hits[at])}else if(e.key==='Escape')inp.blur()};
  return el('div',{className:'find'},inp,list);
}
function cellForm(c,i){
  const box=el('div',{className:'cell'},el('h2',{},'Laptop '+(i+1)),finder(c,i));
  if(!c.l)return box;
  const f=(key,label,tag='input',props={})=>{const inp=el(tag,{value:c[key],...props});
    inp.oninput=()=>{c[key]=inp.value;c.touched=true;if(key==='price'||key==='up'){c.checked=false;tick.checked=false}refresh()};return el('label',{},label,inp)};
  const tick=el('input',{type:'checkbox',checked:c.checked});tick.onchange=()=>{c.checked=tick.checked;c.touched=true;refresh()};
  const n=shop().name,seen=shop().field&&priceOf(c.l),lv=S.shop==='challenger'&&seen,out=lv&&!lv[2];
  const st={live:['ok',`Live from ${n}, looked up today at ${when(S.shop).time||''}${out?'. Sold out online':''}`],saved:['warn',`${liveShop()?'Not on the shop\'s list today. ':''}Saved price from ${seen?dmy(dateOf(seen)):''}${out?'. It was sold out online then':''}`],'':['warn',S.shop==='harvey'?'Type the price from the shop tag':`Not found on ${n}'s website. Type the price if the store sells it`]}[c.src];
  box.append(el('p',{className:'hint '+st[0]},st[1]+'. ',el('a',{href:shop().link(c.l),target:'_blank',rel:'noopener',textContent:'Open '+n+' page'})),
    el('div',{className:'row'},f('price','Price ($)','input',{inputMode:'decimal'}),f('up','Usual price ($)','input',{inputMode:'decimal'}),f('label','Price label')),
    el('label',{className:'check'},tick,'I checked this price against the shop today'),
    ...(saleOn()?[el('p',{className:'hint '+(inSale(c.l)?'ok':'warn')},inSale(c.l)?'The sign shows '+SALE.text+' after the price.':'Gain City does not show the 12% offer on this laptop, so it is left off.')]:[]),
    f('free','Free gift'),
    el('p',{className:'hint '+(c.l.m365?'ok':'')},c.l.m365?(today()<=GIFT_ENDS?'On HP\'s Microsoft 365 Personal list, till 31 Dec 2026.':'HP\'s Microsoft 365 offer ended on 31 Dec 2026.'):'Not on HP\'s Microsoft 365 Personal list.'),
    el('details',{open:!!c.open,ontoggle:e=>c.open=e.target.open},el('summary',{textContent:'Specs and good points'}),
      f('specs','Specs, one per line','textarea',{rows:7}),f('good','Good points, shown in red. Leave empty for none','textarea',{rows:4}),
      el('p',{className:'hint'},c.l.src==='hp'?(c.l.url?el('a',{href:c.l.url,target:'_blank',rel:'noopener',textContent:'Specs from HP Singapore\'s product page'}):'Specs from HP Singapore\'s product page'):'',c.l.src==='hp'&&c.l.note?'. ':'',c.l.note||'',
        c.l.soldered?' Memory is soldered, so it cannot be upgraded.':'')));
  return box;
}
function addonForm(){
  const save=()=>{if(S.shop==='harvey')try{localStorage.setItem('addons-harvey',JSON.stringify(Object.fromEntries(S.addons.map(a=>[a.id,{on:a.on,price:a.price,up:a.up}]))))}catch{}};
  const tick=el('input',{type:'checkbox',checked:S.addChecked});tick.onchange=()=>{S.addChecked=tick.checked;refresh()};
  const rows=S.addons.map(a=>{
    const name=a.name.join(' '),row=el('div',{className:'add'+(a.on?'':' off')});
    const cb=el('input',{type:'checkbox',checked:a.on,ariaLabel:'Show '+name});cb.onchange=()=>{a.on=cb.checked;row.classList.toggle('off',!a.on);save();refresh()};
    const m=(k,t)=>{const x=el('input',{value:a[k],inputMode:'decimal',ariaLabel:t+' for '+name});x.oninput=()=>{a[k]=x.value;a.touched=true;S.addChecked=tick.checked=false;save();refresh()};return x};
    row.append(cb,el('span',{},name),m('price','Price'),m('up','Usual price'));return row});
  $('#addons').replaceChildren(el('div',{className:'add addhead'},...['','Product','Price ($)','Usual ($)'].map(t=>el('span',{},t))),...rows,
    el('label',{className:'check'},tick,'I checked the add-on prices against the shop today'),
    ...(S.shop==='challenger'?[el('p',{className:'hint warn'},''+(n=>n===S.addons.length?'All '+n+' prices are live today.':n+' of '+S.addons.length+' prices are live today; the rest are older saved prices.')(S.addons.filter(a=>liveOf(a.id)).length)+' The Norton 2 and 4 year prices are not online, and in-store offers can differ: check them in the shop.')]:[]));
}
function build(){
  seg('#shops',Object.entries(SHOPS).map(([k,v])=>[k,v.name]),S.shop,k=>{setShop(k);build()});
  seg('#counts',[1,2,3,4].map(n=>[n,n]),S.cells.length,n=>{
    const was=S.cells.length;while(S.cells.length<n)S.cells.push(blank());S.cells.length=n;
    if(was>2!==n>2)S.cells.forEach(c=>{if(c.l){const old=was>2;const cur=c.specs;const now=S.cells;S.cells={length:was};const prev=specsOf(c.l);S.cells=now;if(cur===prev)c.specs=specsOf(c.l)}});
    S.series=S.type=null;build()});
  $('#shopnote').textContent=shop().note+(shop().field?(liveShop()?(when(S.shop).full?' Today\'s prices were looked up at '+when(S.shop).time+' and saved. The next lookup is tomorrow (Singapore time).':' Only part of today\'s lookup worked, at '+when(S.shop).time+'. Reopen the app to try again.'):loading&&S.shop==='challenger'?' Getting today\'s prices...':' These are saved prices from '+dmy([when(S.shop).date||'',SAVED].sort()[1])+(S.shop!=='gaincity'?'. Today\'s could not be loaded. Check the Wi-Fi, then reopen the app.':WEB?', because Gain City only allows live prices in the USB version. Check each one.':'. Today\'s could not be loaded. Check the Wi-Fi, then start Sign Maker.cmd again.')):'');
  $('#salebox').hidden=!(S.shop==='gaincity'&&today()<=SALE.ends);$('#sale').checked=S.sale;
  $('#cells').replaceChildren(...S.cells.map(cellForm));
  $('#promo').value=S.promo;$('#fill').checked=S.fill;
  const none=S.cells.filter(c=>c.l&&!PHOTO_OF[c.l.part]).map(c=>c.l.model);$('#nophoto').textContent=none.length?' No photo available for '+none.join(', ')+'.':'';
addonForm();refresh();
}
$('#sale').onchange=e=>{S.sale=e.target.checked;build()};
$('#fill').onchange=e=>{S.fill=e.target.checked;refresh()};
for(const k of['series','type'])$('#'+k).oninput=e=>{S[k]=e.target.value;refresh()};
$('#promo').onchange=e=>{S.promo=e.target.value;refresh()};
$('#save').onclick=async()=>{
  if(problems().length)return refresh();
  const P=new PptxGenJS();P.defineLayout({name:'D',width:12,height:7.5});P.layout='D';P.theme={headFontFace:'Calibri',bodyFontFace:'Calibri'};
  drawSign(P.addSlide(),model());
  const name=`${shop().name} ${S.cells.map(c=>c.l.model.toUpperCase()).join(' + ')} ${today()}.pptx`;
  try{await P.writeFile({fileName:name});$('#saved').textContent='Saved to your Downloads folder: '+name}catch(e){$('#saved').textContent='Could not save: '+e.message}
};
addEventListener('resize',scale);
// Started on a demo laptop: choose that laptop already
const me=LIVE.part&&LAPTOPS.find(l=>l.part===LIVE.part);if(me)pick(S.cells[0],me);
setShop('challenger');build();
$('#editor').hidden=!WEB;   // a web page cannot see what is installed, so it only shows where to get an editor
loadChallenger();
