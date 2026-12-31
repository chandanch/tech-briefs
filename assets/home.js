"use strict";
(() => {
  const {icon,bookmark,isSaved} = BriefUI;
  const $ = selector => document.querySelector(selector);
  const archive = $('#archive'), query = $('#query'), category = $('#category');
  const week = $('#weekly'), prev = $('#prev'), next = $('#next');
  const calendar = new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Kolkata'});
  function dayKey() {
    const parts = Object.fromEntries(calendar.formatToParts(new Date()).map(p => [p.type,p.value]));
    return [parts.year,parts.month,parts.day].join('-');
  }
  const pretty = (iso,opts={day:'numeric',month:'short',year:'numeric'}) =>
    new Intl.DateTimeFormat('en-GB',{...opts,timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z'));
  const shift = (iso,n) => new Date(Date.parse(iso+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
  let today = dayKey(), briefs = [], savedOnly = false;
  // Use the same Kolkata day as the catalog, including on tabs left open overnight.
  function updateGreeting() {
    const day = dayKey();
    const preview = new URLSearchParams(location.search).get('preview') === 'new-year-2027';
    $('#new-year').hidden = day !== '2027-01-01' && !preview;
    if (!preview && (day === '2026-12-31' || day === '2027-01-01')) {
      const midnight = Date.parse(shift(day, 1) + 'T00:00:00+05:30');
      setTimeout(updateGreeting, Math.max(0, midnight - Date.now()));
    }
  }
  updateGreeting();
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className=cls;
    if (text) node.textContent=text;
    return node;
  }
  function link(item, cls, text) {
    const a = el('a',cls,text || item.title);
    a.href = item.href;
    BriefUI.configureLink(a);
    return a;
  }
  function dateNode(item,small=false) {
    const d = el('time','',pretty(item.date, small ? {weekday:'short',day:'numeric',month:'short'} : undefined));
    d.dateTime=item.date;
    return d;
  }
  function minutes(item) {
    const label=el('span','minutes',item.minutes+' min read');
    label.prepend(icon('clock'));
    return label;
  }
  function topic(item,art=false) {
    const label=el('div','topic',item.category);
    if (art) {
      const badge=el('span','emblem');
      const name = [[/graph|rag/i,'graph'],[/decision|finops/i,'chart'],[/aws|cloud/i,'cloud'],
                    [/azure/i,'layers'],[/agent/i,'agent'],[/python|web|framework/i,'code']].find(([r])=>r.test(item.category));
      badge.append(icon(name?.[1] || 'chip'));
      label.prepend(badge);
    }
    return label;
  }
  function feature(item) {
    const block=el('div','feature-body');
    const info=el('div','eyeline');
    info.append(el('span','label',item.date===today?'Topic of the day':'Latest brief'),dateNode(item));
    const title=el('h1');
    title.append(link(item));
    const insight=el('div','insight'), body=el('p');
    body.append(el('strong','','Key takeaway'), ' '+item.takeaway);
    insight.append(icon('bulb'),body);
    const actions=el('div','hero-actions');
    const read=link(item,'read','Read brief');
    read.append(icon('right'));
    actions.append(read);
    window.TBAudio?.attach(actions,item,'featured');
    actions.append(bookmark(item.href,item.title,true));
    if (item.minutes) actions.append(minutes(item));
    block.append(info,title,el('p','lead',item.summary),insight,actions);
    return block;
  }
  function takeaway(item,prefix) {
    const btn=el('button','peek','Key takeaway');
    btn.type='button';
    btn.append(icon('chevron'));
    const extra=el('div','extra'), inner=el('div');
    inner.append(el('p','',item.takeaway)); extra.append(inner);
    extra.id=prefix+'-'+item.href.slice(0,-5);
    btn.setAttribute('aria-controls',extra.id);
    btn.setAttribute('aria-expanded','false');
    extra.setAttribute('aria-hidden','true');
    btn.addEventListener('click',()=>{
      const open=extra.classList.toggle('open');
      btn.setAttribute('aria-expanded',String(open));
      extra.setAttribute('aria-hidden',String(!open));
    });
    return {btn,extra};
  }
  function weeklyCard(item) {
    const card=el('article','tile'), head=el('div','tile-head'), title=el('h3');
    card.setAttribute('role','listitem');
    const tools=el('div','listen-tools');
    window.TBAudio?.attach(tools,item,'weekly');
    tools.append(bookmark(item.href,item.title));
    head.append(topic(item,true),tools);
    title.append(link(item));
    const foot=el('div','tile-end'), {btn,extra}=takeaway(item,'week');
    foot.append(btn,dateNode(item,true));
    card.append(head,title,el('p','summary',item.summary),foot,extra);
    return card;
  }
  function entry(item) {
    const row=el('article','entry'), meta=el('div','archive-meta'), main=el('div'), tools=el('div','row-tools');
    meta.append(dateNode(item));
    if(item.minutes) meta.append(minutes(item));
    window.TBAudio?.attach(meta,item,'archive');
    const title=el('h3'), {btn,extra}=takeaway(item,'all');
    title.append(link(item));
    main.append(topic(item),title,el('p','summary',item.summary),btn,extra);
    tools.append(bookmark(item.href,item.title),icon('right'));
    row.append(meta,main,tools);
    return row;
  }
  function rotate() {
    const room=week.scrollWidth-week.clientWidth;
    $('.carousel-controls').hidden=room<3;
    prev.disabled=week.scrollLeft<3;
    next.disabled=week.scrollLeft>room-3;
  }
  function step(direction) {
    const first=week.firstElementChild;
    if (!first) return;
    const width=first.getBoundingClientRect().width+parseFloat(getComputedStyle(week).columnGap);
    week.scrollBy({left:width*direction,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  prev.onclick=()=>step(-1);
  next.onclick=()=>step(1);
  week.addEventListener('scroll',rotate,{passive:true});
  new ResizeObserver(rotate).observe(week);

  function renderWeek() {
    const weekday=new Date(today+'T00:00:00Z').getUTCDay();
    const start=shift(today,-((weekday+6)%7)), end=shift(start,6);
    const dateStyle={day:'numeric'};
    if(start.slice(0,7)!==end.slice(0,7))dateStyle.month='short';
    if(start.slice(0,4)!==end.slice(0,4))dateStyle.year='numeric';
    $('#dates').textContent=pretty(start,dateStyle)+' – '+pretty(end);
    const items=briefs.filter(item=>item.date>=start && item.date<=end).reverse();
    week.replaceChildren(...items.map(weeklyCard));
    $('.week-empty').hidden=!!items.length;
    week.hidden=!items.length;
    requestAnimationFrame(rotate);
  }
  function showArchive() {
    const terms=query.value.trim().toLowerCase().split(/\s+/);
    const matches=briefs.filter(item=>{
      if(savedOnly && !isSaved(item.href))return false;
      if(category.value && category.value!==item.category)return false;
      const text=[item.title,item.category,item.summary,item.takeaway,item.date].join(' ').toLowerCase();
      return terms.every(word=>text.includes(word));
    });
    $('.result-count').textContent=matches.length+(matches.length===1?' brief':' briefs');
    $('#all-heading').textContent=savedOnly?'Saved briefs':'All topics';
    $('.saved-view').hidden=!savedOnly;
    $('#saved-link').classList.toggle('active',savedOnly);
    archive.replaceChildren(...matches.map(entry));
    if (!matches.length) {
      const empty=el('div','empty'), noSaves=savedOnly && !briefs.some(item=>isSaved(item.href));
      empty.append(el('h3','',noSaves?'No saved briefs yet':'No matching briefs'),
        el('p','',noSaves?'Use the bookmark on any brief to keep it here.':'Try a different term or clear your filters.'));
      if (noSaves) empty.append(link({href:'#all'},'read','Browse all topics'));
      else {
        const clear=el('button','read','Clear filters');
        clear.onclick=()=>{query.value='';category.value='';showArchive();query.focus();};
        empty.append(clear);
      }
      archive.append(empty);
    }
  }
  query.addEventListener('input',showArchive);
  category.addEventListener('change',showArchive);
  document.addEventListener('briefs:saved',()=>{
    if(!savedOnly)return;
    const focused = document.activeElement;
    const idx=Array.from(archive.querySelectorAll('[data-save]')).indexOf(focused);
    showArchive();
    if(idx>=0) {
      const remaining=archive.querySelectorAll('[data-save]');
      (remaining[Math.min(idx,remaining.length-1)] || query).focus({preventScroll:true});
    }
  });

  const navLinks=[...document.querySelectorAll('.primary a')];
  function scrollSpy() {
    const top=$('.tb-bar').getBoundingClientRect().bottom+Math.min(150,innerHeight*.22);
    const current=$('#all').getBoundingClientRect().top<=top || innerHeight+scrollY>=document.documentElement.scrollHeight-2
      ? (savedOnly?'#saved':'#all') : ($('#week').getBoundingClientRect().top<=top?'#week':'#today');
    for(const a of navLinks) {
      if(a.hash===current) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
  }
  function route(hash, initial=false) {
    const saving=hash==='#saved';
    if(savedOnly!==saving || hash==='#all' || hash==='#saved') {
      savedOnly=saving;
      category.value='';query.value='';
      showArchive();
    }
    const target=saving?$('#all'):document.getElementById(hash.slice(1));
    if(target)target.scrollIntoView({behavior:initial?'instant':'auto'});
    scrollSpy();
  }
  window.addEventListener('scroll',scrollSpy,{passive:true});
  window.addEventListener('hashchange',()=>route(location.hash));
  document.addEventListener('click',event=>{
    const a=event.target.closest('a[href^="#"]');
    if(!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    event.preventDefault();
    if(a.hash!==location.hash)history.pushState(null,'',a.hash);
    route(a.hash);
    if (a.classList.contains('skip-link')) $('#feature a')?.focus({preventScroll:true});
  });
  function find() {
    if(location.hash!=='#all')history.pushState(null,'','#all');
    if(savedOnly)route('#all');
    else $('#all').scrollIntoView();
    query.focus({preventScroll:true});query.select();
  }
  $('#search-shortcut').onclick=find;
  document.addEventListener('keydown',event=>{
    if(event.key!=='/' || event.ctrlKey || event.altKey || event.metaKey || /INPUT|SELECT|TEXTAREA/.test(event.target.tagName))return;
    event.preventDefault();find();
  });
  async function start() {
    const response=await fetch('./briefs.json',{cache:'no-cache'});
    if(!response.ok)throw Error('Catalog unavailable');
    const items=await response.json();
    const seen=new Set();
    briefs=items.filter(b=>{
      if(!b || typeof b.href!=='string' || !/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.html$/.test(b.href) || seen.has(b.href))return false;
      if(b.href.slice(0,10)!==b.date || b.date>today || !['title','category','summary','takeaway'].every(field=>typeof b[field]==='string'))return false;
      seen.add(b.href);return true;
    }).sort((a,b)=>b.date.localeCompare(a.date));
    if(!briefs.length)throw Error('No published briefs');
    $('#feature').replaceChildren(feature(briefs[0]));
    for(const name of [...new Set(briefs.map(b=>b.category))].sort())category.add(new Option(name,name));
    renderWeek();showArchive();
    if(location.hash)route(location.hash,true);
    else scrollSpy();
  }
  start().catch(()=>{
    $('#week').hidden=true;$('#all').hidden=true;
    $('#feature').replaceChildren(el('h1','','Tech Briefs'),el('p','lead','The catalog couldn’t load. Try refreshing or open the collection on GitHub.'),
      link({href:'https://github.com/chandanch/tech-briefs'},'read','Browse on GitHub'));
  });
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && dayKey()!==today)location.reload();
  });
})();
