'use strict';
const $ = s => document.querySelector(s);
const {entries, categories} = JSON.parse($('#data').textContent);
function icon(name) {
  return '<svg aria-hidden="true" class="'+(name==='bookmark'?'bm':'')+'"><use href="#icon-'+name+'"/></svg>';
}
const escapeText = text => String(text).replace(/[&<>"']/g, c=>'&#'+c.charCodeAt(0)+';');
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const key = 'skydive-';
function read(name, fallback) {
  try { return JSON.parse(localStorage.getItem(key+name)) ?? fallback; }
  catch { return fallback; }
}
function write(name, value) {
  try { localStorage.setItem(key+name,JSON.stringify(value)); } catch {}
}
const saved = new Set(read('saved',[]));
const sort = $('#sort'), input = $('#search'), wall = $('#wall');
let category = 'All', onlySaved = false, view = read('view','grid');
let cols = read('cols',3), random = [];
const formats = new Intl.NumberFormat('en',{notation:'compact', maximumFractionDigits:1});
const choices = {All:'layout-grid',...categories};
function theme(dark) {
  document.documentElement.classList.toggle('dark',dark);
  $('#theme').innerHTML=icon(dark?'sun':'moon');
  $('#theme').setAttribute('aria-pressed',dark);
}
theme(read('dark',false));
$('#theme').onclick=()=>{
  const dark=!document.documentElement.classList.contains('dark');
  theme(dark);
  write('dark',dark);
};
entries.forEach((r,i)=>{
  r.i=i;
  const previews=r.previews || [];
  const labels=r.platforms.filter(name=>!previews.includes(name));
  if(previews.length) labels.push(previews.join('/')+' (preview)');
  r.tag=labels.join(', ');
  r.search=[r.title,r.source,r.tag,r.blurb,r.summary,r.license].join(' ').toLowerCase();
});
function shuffle() {
  random=entries.map(()=>Math.random());
}
function tabs(){
  $('.categories').innerHTML=Object.keys(choices).map(c=>{
    const n=entries.filter(e=>(c==='All'||e.platforms.includes(c))&&(!onlySaved||saved.has(e.url))).length;
    return '<button data-tab="'+c+'">'+icon(choices[c])+c+'<small>'+n+'</small></button>';
  }).join('');
}
function layout(){
  const max=innerWidth<610?1:innerWidth<=850?2:innerWidth<1150?3:4;
  const count=Math.min(cols,max);
  $('#count').textContent=count;
  $('#minus').disabled=count<=2;
  $('#plus').disabled=count>=max;
  $('.columns').hidden=view==='list';
  wall.style.setProperty('--cols',count);
  wall.classList.toggle('list',view==='list');
  wall.classList.toggle('compact',view==='grid' && count===4);
  for(const name of ['list','grid']) $('#'+name).setAttribute('aria-pressed',view===name);
}
// Old contact sheets use two columns. Individual posters use their numeric filename.
const sheets = [
  ['covers', [0,1,2,3,4,5]],
  ['more', [6,7,8,9,10,11]],
  ['flight', [12,13,14,15,16,17,18,19]],
  ['radio', [20,21,22,23,24,25,null,27]]
];
const positions=new Map();
for(const [file,slots] of sheets){
  const rows=slots.length/2;
  slots.forEach((id,index)=>{
    if(id==null) return;
    const x=(index%2)*100, y=Math.floor(index/2)*100/(rows-1);
    positions.set(id,'url(assets/'+file+'.webp) '+x+'% '+y+'% / 202% '+rows*101+'%');
  });
}
function poster(id,repoId) {
  if(id==null) return '<div class="poster" aria-hidden="true">'+document.getElementById('art-'+repoId).innerHTML+'</div>';
  const background=positions.get(id) || 'url(assets/'+id+'.webp) center / cover';
  return '<div aria-hidden="true" class="poster" style="background:'+escapeText(background)+'"></div>';
}
function card(r) {
  const n=r.cover, marked=saved.has(r.url);
  const website=r.website?'<a class="website" href="'+escapeText(r.website)+'" target="_blank" rel="noopener">Website '+icon('external-link')+'</a>':'';
  const name=escapeText(r.title.split(' · ')[0]);
  const owner=escapeText(r.title.split(' · ')[1] || 'GitHub');
  const star='<span class="stars" title="'+r.stars+' GitHub stars">'+icon('star')+formats.format(r.stars)+'</span>';
  return '<article class="card">'+poster(n,r.proof.id)+
    '<div class="copy"><h3><a aria-label="'+escapeText(r.title)+'" href="'+escapeText(r.url)+'" target="_blank" rel="noopener" title="'+escapeText(r.source)+'">'+name+'</a></h3>'+
    '<span class="tag">'+escapeText(r.tag)+'</span>'+
    '<p>'+escapeText(r.blurb)+'</p>'+
    '<div class="lower"><a class="owner" href="'+escapeText(r.url)+'" target="_blank" rel="noopener" title="'+escapeText(r.source)+'">'+icon('github')+'<span>'+owner+'</span></a>'+star+website+'</div></div>'+
    '<button class="save" aria-label="Save '+escapeText(r.title)+'" aria-pressed="'+marked+'" data-id="'+r.i+'">'+icon('bookmark')+'</button></article>';
}
function updateSaved(){
  $('#saved').setAttribute('aria-pressed',onlySaved);
  $('#saved b').textContent=saved.size;
  $('#saved b').hidden=!saved.size;
}
function render(){
  const terms=input.value.toLowerCase().trim().split(/\s+/);
  const rows=entries.filter(r=>(category==='All'||r.platforms.includes(category))&&
    (!onlySaved||saved.has(r.url))&&terms.every(t=>r.search.includes(t)));
  const compare={
    stars:(a,b)=>(b.stars??-1)-(a.stars??-1),
    newest:(a,b)=>(b.date||'').localeCompare(a.date||''),
    random:(a,b)=>random[a.i]-random[b.i]
  };
  if(compare[sort.value]) rows.sort(compare[sort.value]);
  $('#reshuffle').hidden=sort.value!=='random';
  document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===category));
  updateSaved();
  $('#summary').hidden=(!input.value&&!onlySaved&&category==='All')||!rows.length;
  $('#summary span').textContent=rows.length+(onlySaved?' saved':'')+(rows.length===1?' result':' results');
  $('#empty').hidden=!!rows.length;
  $('#empty h2').textContent=onlySaved&&!saved.size?'Nothing saved yet':'No matches';
  $('#empty p').textContent=onlySaved&&!saved.size?'Use the bookmark on any card to keep it here.':'Try another search or clear the filters.';
  wall.innerHTML=rows.map(card).join('');
  const params=new URLSearchParams();
  if(category!=='All') params.set('category',category);
  if(input.value) params.set('q',input.value);
  if(sort.value!=='curated') params.set('sort',sort.value);
  if(onlySaved) params.set('saved','1');
  history.replaceState(null,'',location.href.split('#')[0]+(params.size?'#'+params:''));
}
function restore(){
  const params=new URLSearchParams(location.hash.slice(1));
  category=Object.keys(choices).find(c=>c===params.get('category'))||'All';
  input.value=params.get('q')||'';
  sort.value=params.get('sort')||'curated';
  if(!sort.value) sort.value='curated';
  onlySaved=params.get('saved')==='1';
  shuffle();tabs();layout();render();
}
function reset(){
  onlySaved=false;input.value='';category='All';sort.value='curated';tabs();render();
}
$('.categories').onclick=e=>{
  const b=e.target.closest('button');
  if(!b) return;
  category=b.dataset.tab===category?'All':b.dataset.tab;
  b.scrollIntoView({block:'nearest',inline:'nearest'});
  render();
};
const review=$('#review');
entries.forEach(r=>review.add(new Option(r.source,r.i)));
review.onchange=()=>{
  const r=entries[review.value], p=r.proof;
  const link=(path,label)=>'<a target="_blank" rel="noopener" href="'+escapeText(r.url+path)+'">'+escapeText(label)+' ↗</a>';
  const stamp=str=>str.replace('T',' ').replace('Z',' UTC');
  $('#proof').innerHTML='<h2>'+escapeText(r.title)+'</h2>'+link('',r.source)+
    '<p>Repository created<br><strong>'+stamp(r.date)+'</strong></p>'+
    '<p>First visible commit<br><strong>'+stamp(p.commit_date)+'</strong></p>'+
    link('/commit/'+p.root,'Inspect '+p.root.slice(0,8))+
    '<p>Earliest pull requests at review</p><div class="prs">'+(p.early_prs.map(pr=>link('/pull/'+pr.number,'#'+pr.number)).join('')||'None recorded')+'</div>'+
    link('/blob/'+p.head+'/'+p.license_file,'License · '+(p.alternate?'Apache-2.0':r.license))+
    (p.alternate?link('/blob/'+p.head+'/'+p.alternate,'License · MIT'):'')+
    link('/tree/'+p.head,'Reviewed source')+'<p>Platform claims come from the project. This review checks public history and does not certify the software.</p>';
  review.selectedIndex=0;
  modal('proof');
};
wall.onclick=e=>{
  const b=e.target.closest('.save');
  if(!b) return;
  const url=entries[b.dataset.id].url;
  if(saved.has(url)) saved.delete(url); else saved.add(url);
  write('saved',[...saved]);
  b.setAttribute('aria-pressed',saved.has(url));
  if(onlySaved){tabs();render();} else updateSaved();
};
$('#saved').onclick=()=>{
  const newValue=!onlySaved;
  category='All';input.value='';onlySaved=newValue;tabs();render();
  if(onlySaved) $('#gallery').scrollIntoView();
};
$('#summary button').onclick=$('#empty button').onclick=reset;
for(const v of ['grid','list']) $('#'+v).onclick=()=>{view=v;write('view',view);layout();};
for(const v of ['minus','plus']) $('#'+v).onclick=()=>{
  cols=Number($('#count').textContent)+(v==='minus'?-1:1);
  write('cols',cols);layout();
};
input.oninput=render;
sort.onchange=$('#reshuffle').onclick=()=>{shuffle();render();};
window.addEventListener('resize',layout);
window.addEventListener('hashchange',()=>{if(!['#top','#gallery'].includes(location.hash))restore();});
document.addEventListener('keydown',e=>{
  if($('#info').open||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='/'&&e.target!==input){e.preventDefault();input.focus();input.select();}
  if(e.key==='Escape'&&e.target===input){input.value='';input.blur();render();}
});
function modal(how){
  $('#how').hidden=how!==true;$('#credits').hidden=how!==false;$('#proof').hidden=how!=='proof';$('#info').showModal();$('#info').scrollTop=0;
}
$('#contribute').onclick=()=>modal(true);
$('#about').onclick=()=>modal(false);
$('.close').onclick=()=>$('#info').close();
$('#info').onclick=e=>{if(e.target===$('#info'))$('#info').close();};
restore();
