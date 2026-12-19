/* Shared narration for article, daily, week and archive views. No speech API or model on the client. */
(() => {
  'use strict';
  const entries = fetch('./audio/index.json',{cache:'no-cache'})
    .then(r => r.ok ? r.json() : {}).catch(() => ({}));
  const article = location.pathname.split('/').pop();
  const passages = Array.from(document.querySelectorAll('[data-say]'));
  const inReader = passages.length > 0;
  const pathPlay = 'M6 3 21 12 6 21z', pathPause = 'M5 4h5v16H5zM14 4h5v16h-5z';
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2,'0');
  const host = document.createElement('div');
  host.id = 'tb-audio';
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `<link rel="stylesheet" href="assets/player.css?v=1"><section id="player" class="player" aria-label="Read aloud controls" hidden>
<div class="grid">
<div class="chapters"><svg viewbox="0 0 24 24" aria-hidden="true" class="wave"><path d="M2 10v4 M6 7v10 M10 2v20 M14 6v12 M18 4v16 M22 10v4"></path></svg>
<label class="selector"><span id="chapterName" aria-hidden="true">Opening</span><svg viewbox="0 0 24 24" aria-hidden="true" class=""><path d="m6 9 6 6 6-6"></path></svg>
<select id="section" aria-label="Jump to a section"></select></label>
</div>
<label class="follow" title="Scroll to the passage being read"><input type="checkbox" id="follow" checked aria-label="Follow text"><span class="switch"></span>Follow</label>
<a id="toArticle" hidden>Read ↗</a>
<div class="speed" title="Playback speed"><select aria-label="Playback speed" id="speed"><option value="0.8">0.8×</option><option value="0.9">0.9×</option><option selected value="1">1×</option><option value="1.1">1.1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option></select></div>
<button id="again" class="control" aria-label="Restart from the beginning" title="Restart from the beginning"><svg viewbox="0 0 24 24" aria-hidden="true" class=""><path d="M3 11a9 9 0 1 1 2.7 7M3 4v7h7"></path></svg></button>
<a id="download" class="control" aria-label="Save MP3" title="Save MP3" download><svg viewbox="0 0 24 24" aria-hidden="true" class=""><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"></path></svg></a>
<button id="close" class="control" aria-label="Close player and pause" title="Close player and pause (Esc)"><svg viewbox="0 0 24 24" aria-hidden="true" class=""><path d="M6 6l12 12M18 6 6 18"></path></svg></button>
<div class="transport">
<button class="control" id="prev" aria-label="Back 15 seconds" title="Back 15 seconds"><svg class="skip" viewbox="0 0 32 32" aria-hidden="true"><path transform="translate(0,0)" d="M5 12a12 12 0 1 1 -.2 9M5 6v6h6"></path><text x="16.5" y="21.3" fill="currentColor" stroke="none" font-family="DM Sans,Arial,sans-serif" font-weight="700" font-size="12" text-anchor="middle">15</text></svg></button>
<button class="control" id="play" aria-label="Play"><svg viewbox="0 0 24 24" aria-hidden="true" class="solid"><path d="M6 3 21 12 6 21z"></path></svg></button>
<button class="control" id="next" aria-label="Forward 15 seconds" title="Forward 15 seconds"><svg class="skip" viewbox="0 0 32 32" aria-hidden="true"><path transform="translate(32,0) scale(-1,1)" d="M5 12a12 12 0 1 1 -.2 9M5 6v6h6"></path><text x="16.5" y="21.3" fill="currentColor" stroke="none" font-family="DM Sans,Arial,sans-serif" font-weight="700" font-size="12" text-anchor="middle">15</text></svg></button>
</div>
<div class="timeline"><span id="elapsed">0:00</span><input aria-label="Playback position" type="range" min="0" max="1" value="0" step="0.01" id="seek"><span id="length">0:00</span></div>
</div>
<div id="msg" role="status" hidden>Playback couldn’t start. Try the audio controls below or save the MP3 to listen.</div>
<audio id="narration" preload="none"></audio>
</section>`;
  document.body.append(host);
  const $ = id => root.getElementById(id);
  const panel = $('player'), audio = $('narration'), speed = $('speed'), seek = $('seek');
  const chapter = $('section'), follow = $('follow');
  follow.closest('label').hidden = !inReader;
  $('toArticle').hidden = inReader;
  let item, info, current = -1, savedSecond = -1, pendingTime = null, lastButton, titleButton, mini;
  let attempt = 0;
  function valid(data) {
    return data && data.duration > 0 && Array.isArray(data.starts) && data.starts[0] === 0 &&
      data.starts.every((v,i,a) => Number.isFinite(v) && v < data.duration && (!i || v > a[i-1])) &&
      Array.isArray(data.chapters) && data.chapters[0]?.[0] === 0 &&
      data.chapters.every(([i,label]) => Number.isInteger(i) && i >= 0 && i < data.starts.length && typeof label === 'string');
  }
  function read(href) {
    try { return JSON.parse(localStorage.getItem('tb.listen.'+href)) || {}; } catch { return {}; }
  }
  function save() {
    if (!info || pendingTime !== null || audio.error) return;
    const t = audio.ended ? 0 : audio.currentTime;
    try {
      localStorage.setItem('tb.listen.'+item.href, JSON.stringify({t, rate:speed.value, follow:follow.checked}));
    } catch { /* Listening still works when storage is disabled. */ }
    savedSecond = Math.floor(t);
  }
  function updateButton(btn) {
    const selected = btn.dataset.episode === item?.href;
    const playing = selected && !audio.paused && !audio.ended;
    const resume = selected ? audio.currentTime > .1 : read(btn.dataset.episode).t > .1;
    const verb = playing ? 'Pause' : selected && audio.ended ? 'Replay' : resume ? 'Resume' : inReader ? 'Read aloud' : 'Listen';
    btn.setAttribute('aria-expanded', String(selected && !panel.hidden));
    btn.title = verb + ' · ' + btn.dataset.title;
    btn.setAttribute('aria-label', inReader ? verb : btn.title);
    btn.querySelector('path').setAttribute('d', playing ? pathPause : pathPlay);
    const label = btn.querySelector('.verb');
    if (label) label.textContent = verb;
  }
  function update() {
    const playing = !audio.paused && !audio.ended;
    $('play').querySelector('path').setAttribute('d',playing ? pathPause : pathPlay);
    $('play').title = playing ? 'Pause' : audio.ended ? 'Replay' : 'Play';
    $('play').setAttribute('aria-label',$('play').title);
    document.querySelectorAll('.tb-listen').forEach(updateButton);
  }
  function measure() {
    const height = panel.hidden ? 0 : panel.offsetHeight + parseFloat(getComputedStyle(panel).bottom) + 16;
    document.body.style.setProperty('--player-height', Math.ceil(height)+'px');
  }
  function showMini() {
    if (mini) mini.hidden = !panel.hidden ||
      titleButton.getBoundingClientRect().bottom > document.querySelector('.tb-bar').offsetHeight;
  }
  function reveal() {
    if (!inReader || !follow.checked || panel.hidden || current < 0) return;
    const line = passages[current];
    for (const details of [...document.querySelectorAll('details')]) {
      if (details.contains(line)) details.open = true;
    }
    const r = line.getBoundingClientRect();
    const top = document.querySelector('.tb-bar').offsetHeight + 20;
    const bottom = innerHeight - panel.offsetHeight - parseFloat(getComputedStyle(panel).bottom) - 22;
    if (r.top < top || r.bottom > bottom) {
      const delta = r.top - top - Math.max(0,(bottom-top-r.height)*.35);
      window.scrollBy({top:delta,behavior:'instant'});
    }
  }
  function sync(scroll = false) {
    if (!info || panel.hidden) return;
    const t = Math.min(pendingTime ?? audio.currentTime, info.duration);
    seek.value = t;
    seek.style.setProperty('--percentage',100*t/info.duration+'%');
    seek.setAttribute('aria-valuetext',clock(t)+' of '+clock(info.duration));
    $('elapsed').textContent = clock(t);
    let i = info.starts.length-1;
    while (i>0 && info.starts[i] > t+.005) i--;
    if (i !== current) {
      passages[current]?.classList.remove('tb-speaking');
      current = i;
      passages[current]?.classList.add('tb-speaking');
      const [start, name] = info.chapters.filter(([n]) => n<=i).pop();
      chapter.value = String(start);
      $('chapterName').textContent = inReader ? name : (start ? name : item.title);
      chapter.title = item.title+' · '+name;
      if (scroll) reveal();
    }
    if (Math.abs(Math.floor(t)-savedSecond) >= 3) save();
  }
  function go(t, scroll = true) {
    if (!info) return;
    const next = Math.max(0,Math.min(t,info.duration));
    if (audio.readyState === 0) pendingTime = next;
    else { pendingTime = null; audio.currentTime = next; }
    sync(); save(); update();
    if (scroll) reveal();
  }
  function load(brief, data) {
    if (item?.href === brief.href && !audio.error) return;
    if (item) { audio.pause(); save(); }
    const saved = read(brief.href);
    item = brief; info = data; current = -1; savedSecond = -1;
    pendingTime = Number.isFinite(saved.t) && saved.t > 0 && saved.t < info.duration-1 ? saved.t : 0;
    speed.value = Array.from(speed.options).some(o => o.value === saved.rate) ? saved.rate : '1';
    follow.checked = saved.follow !== false;
    chapter.replaceChildren(...data.chapters.map(([n,title]) =>
      new Option(clock(data.starts[n])+' · '+title,String(n))));
    $('length').textContent = clock(info.duration);
    seek.max = info.duration;
    $('toArticle').href = item.href;
    $('toArticle').title = 'Read '+item.title;
    const file = brief.href.replace(/\.html$/,'.mp3');
    $('download').href = './audio/'+file;
    $('download').download = file;
    audio.src = $('download').href;
    audio.defaultPlaybackRate = Number(speed.value);
  }
  function failed() {
    if (panel.hidden) return;
    $('msg').hidden = false;
    $('msg').textContent = 'Audio couldn’t load. Check your connection and try Play again, or save the MP3.';
    update(); measure();
  }
  function play() {
    const request = ++attempt;
    if (audio.error) load(item,info);
    $('msg').hidden = true;
    panel.hidden = false;
    document.body.classList.add('tb-listening');
    if (audio.ended) go(0,false);
    // Start synchronously inside the user gesture to satisfy mobile media policies.
    audio.play().then(() => {
      if (request === attempt && !panel.hidden) { update(); reveal(); }
    }).catch(error => {
      if (request === attempt && error.name !== 'AbortError') failed();
    });
    measure(); showMini(); sync(); update();
  }
  function close() {
    if (panel.hidden) return;
    attempt++;
    audio.pause(); save();
    passages[current]?.classList.remove('tb-speaking');
    current = -1;
    panel.hidden = true;
    document.body.classList.remove('tb-listening');
    measure(); showMini(); update();
    const back = inReader ? (mini.hidden ? titleButton : mini) : lastButton;
    if (back?.isConnected) back.focus({preventScroll:true});
  }
  function button(brief, data, mode) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tb-listen '+mode;
    btn.dataset.episode = brief.href;
    btn.dataset.title = brief.title;
    btn.setAttribute('aria-controls',host.id);
    btn.innerHTML = '<span class="tb-dot"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></span>';
    if (mode !== 'weekly' && mode !== 'tb-audio-mini') {
      const label = document.createElement('span');
      label.className = 'verb'; btn.append(label);
    }
    if (mode === 'title' || mode === 'archive') {
      const length = document.createElement('small');
      length.textContent = clock(data.duration); btn.append(length);
    }
    btn.addEventListener('click',() => {
      lastButton = btn;
      if (brief.href === item?.href && !audio.paused && !audio.error) audio.pause();
      else { load(brief,data); play(); }
      if (mode === 'tb-audio-mini' || btn.matches(':focus-visible')) $('play').focus({preventScroll:true});
    });
    updateButton(btn);
    return btn;
  }
  audio.addEventListener('loadedmetadata',() => {
    if (!info) return;
    audio.playbackRate = Number(speed.value);
    if (pendingTime !== null) {
      const t = pendingTime;
      pendingTime = null;
      if (t > 0) audio.currentTime = t;
    }
    sync(); update();
  });
  audio.addEventListener('timeupdate',()=>sync(!audio.paused && !audio.seeking));
  audio.addEventListener('play',update);
  audio.addEventListener('pause',()=>{save();update()});
  audio.addEventListener('ended',()=>{save();update()});
  audio.addEventListener('error',failed);
  window.addEventListener('pagehide',()=>{audio.pause();save()});
  window.addEventListener('keydown',e=>{if(e.key==='Escape' && !e.defaultPrevented)close()});
  $('close').onclick = close;
  $('play').onclick = () => audio.paused || audio.ended || audio.error ? play() : audio.pause();
  $('prev').onclick = () => go((pendingTime ?? audio.currentTime)-15);
  $('next').onclick = () => go((pendingTime ?? audio.currentTime)+15);
  $('again').onclick = () => go(0);
  chapter.onchange = () => go(info.starts[Number(chapter.value)]);
  seek.oninput = () => go(Number(seek.value),false);
  seek.onchange = reveal;
  speed.onchange = () => {audio.playbackRate=Number(speed.value);save()};
  follow.onchange = () => {save();reveal()};
  new ResizeObserver(measure).observe(panel);
  window.TBAudio = {
    attach(container,brief,mode) {
      entries.then(map => {
        const data = map[brief.href];
        if (valid(data)) container.append(button(brief,data,mode));
      });
    }
  };
  if (!inReader) return;
  entries.then(map => {
    const data = map[article], title = document.querySelector('h1');
    if (!valid(data) || !title || data.starts.length !== passages.length) return;
    const brief = {href:article,title:title.innerText.replace(/\s+/g,' ')};
    titleButton = button(brief,data,'title');
    const headline = document.createElement('div');
    headline.className = 'tb-headline';
    title.before(headline);
    headline.append(title,titleButton);
    mini = button(brief,data,'tb-audio-mini');
    document.querySelector('.tb-bar .tb-tools').insertBefore(mini,document.querySelector('.tb-save'));
    showMini();
    window.addEventListener('scroll',showMini,{passive:true});
    window.addEventListener('resize',showMini);
    passages.forEach((line,i) => {
      line.addEventListener('click',event => {
        if (panel.hidden || !window.getSelection()?.isCollapsed ||
            event.target.closest('a,button,input,label,select,summary,textarea,[contenteditable]')) return;
        go(data.starts[i],false); play();
      });
    });
  });
})();
