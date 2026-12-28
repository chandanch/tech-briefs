"use strict";
(() => {
  const $ = selector => document.querySelector(selector);
  const preview = $('#news-preview');
  const topics = ['Cloud', 'AI', 'Context Engineering', 'Python', 'Web', 'Security', 'DevOps'];
  const here = preview ? './updates/' : './';
  const day = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Kolkata'}).format(new Date());
  const today = day();
  const isoDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  const format = (date, long = false) => new Intl.DateTimeFormat('en-GB', {
    day:'numeric', month:long ? 'long' : 'short', year:'numeric', timeZone:'UTC'
  }).format(new Date(date + 'T00:00:00Z'));
  const count = n => n + (n === 1 ? ' update' : ' updates');
  const node = (tag, cls, value) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (value) el.textContent = value;
    return el;
  };
  const link = (url, label, cls) => {
    const el = node('a', cls, label);
    el.href = url;
    return el;
  };
  const readingLink = (url, label, cls) => {
    const el = link(url, label, cls);
    el.target = '_blank';
    el.rel = 'noopener';
    el.title = 'Opens in a new tab';
    return el;
  };
  const issueUrl = (date, item) => here + '?date=' + date + (item ? '#' + item.id : '');
  const icon = name => BriefUI.icon(name);
  const badgeIcon = {Cloud:'cloud',AI:'chip','Context Engineering':'layers',Python:'code',Web:'code',Security:'lock',DevOps:'pipeline'};
  function topicIcon(topic) {
    const name = badgeIcon[topic];
    if (name !== 'lock' && name !== 'pipeline') return icon(name);
    const svg = icon('layers');
    svg.querySelector('path').setAttribute('d', name === 'lock'
      ? 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3'
      : 'M8 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0m14 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 6h7a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h7');
    return svg;
  }
  function https(url) {
    try { return new URL(url).protocol === 'https:'; }
    catch { return false; }
  }
  function validItem(item,date) {
    return item && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(item.id) && isoDay(item.announced)
      && item.announced <= date && Array.isArray(item.topics) && item.topics.length
      && item.topics.every(t => topics.includes(t))
      && ['title','summary','action','status','source','url','id'].every(k => typeof item[k] === 'string' && item[k].trim())
      && https(item.url)
      && (!item.brief || /^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.html$/.test(item.brief));
  }
  function teaser(issue) {
    $('#news-stamp').textContent = format(issue.date) + ' · ' + count(issue.items.length);
    for (const item of issue.items.slice(0,2)) {
      const a = readingLink(issueUrl(issue.date,item),item.title);
      a.prepend(topicIcon(item.topics[0]));
      preview.append(a);
    }
  }
  function story(item,date,topic) {
    const article = node('article','dispatch');
    article.id = item.id;
    const meta = node('div','dispatch-meta');
    const category = link('./?archive=1&topic=' + encodeURIComponent(topic),topic);
    category.prepend(topicIcon(topic));
    const when = node('time','','Announced ' + format(item.announced));
    when.dateTime = item.announced;
    when.title = 'Announcement date';
    meta.append(category,node('span','release-state',item.status),when);
    const heading = node('h3');
    heading.append(readingLink(issueUrl(date,item),item.title));
    const next = node('p','team-action');
    next.append(node('strong','','For your team'),document.createTextNode(' ' + item.action));
    const source = readingLink(item.url,item.source,'original');
    source.append(icon('right'));
    const links = node('div','dispatch-links');
    links.append(source);
    if (item.brief) {
      const related = readingLink('../'+item.brief,'Read the related brief','related');
      related.append(icon('right'));
      links.append(related);
    }
    article.append(meta,heading,node('p','change',item.summary),next,links);
    return article;
  }
  function archiveRow(item,date,topic) {
    const a = readingLink(issueUrl(date,item),'','archive-link');
    const caption = node('span','archive-tag',topic);
    caption.prepend(topicIcon(topic));
    a.append(caption,node('strong','',item.title),node('span','archive-status',item.status),icon('right'));
    return a;
  }
  function browse(editions) {
    const url = new URL(location.href);
    const archive = url.searchParams.has('archive');
    const date = url.searchParams.get('date') || editions[0].date;
    const index = editions.findIndex(d => d.date === date);
    const target = $('#editions'), result = $('#news-result'), filter = $('#topic'), search = $('#search');
    const originalOrder = new Map();
    const selected = archive ? editions : editions.slice(index,index+1);
    if (!archive && index === -1) {
      result.replaceChildren('That edition isn’t available. ',link('./','Open the latest edition'));
      $('.news-controls').hidden = true;
      return;
    }
    if (archive) {
      $('#collection').setAttribute('aria-current','page');
      $('#search-field').hidden = false;
      search.value = url.searchParams.get('q') || '';
    } else {
      search.value = '';
      if (index === 0) $('#latest').setAttribute('aria-current','page');
      selected[0].items.forEach((item,i) => originalOrder.set(item.id,String(i+1).padStart(2,'0')));
    }
    document.title = (archive ? 'Archive' : format(date)) + ' · What’s New in Tech · Tech Briefs';
    for (const name of topics) filter.add(new Option(name,name));
    const initial = url.searchParams.get('topic');
    filter.value = topics.includes(initial) ? initial : '';
    function render() {
      const term = search.value.trim().toLowerCase();
      const matches = selected.map(issue => ({date:issue.date,items:issue.items.filter(item =>
        (!filter.value || item.topics.includes(filter.value)) &&
        (!term || [item.title,item.summary,item.action,item.source,item.status,...item.topics,format(issue.date,true),issue.date].join(' ').toLowerCase().includes(term))
      )})).filter(issue=>issue.items.length);
      const total = matches.reduce((sum,issue)=>sum+issue.items.length,0);
      target.replaceChildren();
      result.textContent = archive
        ? count(total) + ' across ' + matches.length + (matches.length === 1 ? ' edition' : ' editions')
        : format(date,true) + '  ·  ' + count(total);
      if (!total) {
        const empty = node('div','news-empty');
        empty.append(node('h2','',archive ? 'No matching updates' : 'No matching updates in this edition'));
        if (!archive) empty.append(link('./?archive=1&topic='+encodeURIComponent(filter.value),'Search this topic in the archive'));
        const reset = node('button','','Clear filters');
        reset.type='button';
        reset.onclick = () => { search.value=''; filter.value=''; changeFilters(); filter.focus(); };
        empty.append(reset);
        target.append(empty);
        return;
      }
      if (archive) {
        for (const issue of matches) {
          const section = node('section','news-group');
          const heading = node('h2');
          const a = readingLink(issueUrl(issue.date),format(issue.date,true));
          a.append(icon('right'));
          heading.append(a);
          section.append(heading,...issue.items.map(item => archiveRow(item,issue.date,filter.value || item.topics[0])));
          target.append(section);
        }
        return;
      }
      const layout = node('div','edition-layout');
      const feed = node('section','dispatches');
      feed.append(node('h2','visually-hidden','Updates for '+format(date,true)));
      const rail = node('nav','contents');
      rail.setAttribute('aria-label','In this edition');
      rail.append(node('h2','','In this edition'));
      for (const item of matches[0].items) {
        const jump = link('#'+item.id,item.title,'jump');
        jump.prepend(node('span','',originalOrder.get(item.id)));
        rail.append(jump);
        feed.append(story(item,date,filter.value || item.topics[0]));
      }
      const browseAll = link('./?archive=1','Browse all updates','original');
      browseAll.append(icon('right'));
      rail.append(browseAll);
      layout.append(feed,rail);
      const pager = node('nav','edition-nav');
      pager.setAttribute('aria-label','More editions');
      if (editions[index+1]) pager.append(link(issueUrl(editions[index+1].date),'← '+format(editions[index+1].date)));
      pager.append(link('./?archive=1','All editions'));
      if (index > 0) pager.append(link(issueUrl(editions[index-1].date),format(editions[index-1].date)+' →'));
      target.append(layout,pager);
    }
    function changeFilters() {
      url.hash='';
      for (const [key,value] of [['topic',filter.value],['q',search.value.trim()]]) {
        if (value) url.searchParams.set(key,value);
        else url.searchParams.delete(key);
      }
      history.replaceState(null,'',url);
      render();
    }
    filter.onchange = changeFilters;
    search.oninput = changeFilters;
    render();
    if (location.hash === '#search' && archive) search.focus();
    else if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'});
  }
  async function load() {
    const response = await fetch(here+'editions.json',{cache:'no-cache'});
    if (!response.ok) throw Error('Updates unavailable');
    const raw = await response.json();
    const editions = raw.filter(e=>e && isoDay(e.date) && e.date<=today && Array.isArray(e.items)
      && e.items.length && new Set(e.items.map(i=>i?.id)).size === e.items.length && e.items.every(i=>validItem(i,e.date))).sort((a,b)=>b.date.localeCompare(a.date));
    if (!editions.length) throw Error('Empty catalog');
    if (preview) teaser(editions[0]);
    else browse(editions);
  }
  load().catch(()=>{
    if (preview) { preview.hidden = true; return; }
    $('.news-controls').hidden = true;
    $('#news-result').replaceChildren('Updates couldn’t load. ',link(location.href,'Try again'),' or ',link('../','read Tech Briefs'));
  });
  if (!preview) document.addEventListener('visibilitychange',()=>{
    if (!document.hidden && day() !== today && !location.search) location.reload();
  });
})();
