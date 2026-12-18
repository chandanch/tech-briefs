"use strict";
(() => {
  const progress = document.querySelector('.tb-progress');
  const title = document.title.split(' | ')[0];
  const tools = document.querySelector('.tb-bar .tb-tools');
  const file = location.pathname.split('/').pop();
  tools.insertBefore(BriefUI.bookmark(file,title,true),tools.querySelector('.tb-theme'));
  const update = () => {
    const total = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = 'scaleX(' + (total>0 ? Math.min(1,Math.max(0,scrollY/total)) : 0) + ')';
  };
  window.addEventListener('scroll',update,{passive:true});
  new ResizeObserver(update).observe(document.body);
  update();
})();
