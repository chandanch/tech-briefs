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

  let copyNumber = 0;
  document.querySelectorAll('pre > code').forEach(code => {
    const pre = code.parentElement;
    if (pre.closest('.code')?.querySelector('button#copy')) return;

    const number = ++copyNumber;
    const frame = document.createElement('div');
    frame.className = 'tb-code-block';
    pre.before(frame);
    frame.append(pre);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tb-copy-code';
    button.textContent = 'Copy code';
    button.setAttribute('aria-label', 'Copy code sample ' + number);
    button.title = 'Copy code';
    button.setAttribute('aria-live', 'polite');
    frame.append(button);

    let reset;
    button.addEventListener('click', async () => {
      const value = code.textContent.replace(/\r\n?/g, '\n');
      let copied = false;
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
        await navigator.clipboard.writeText(value);
        copied = true;
      } catch {
        const field = document.createElement('textarea');
        field.value = value;
        field.setAttribute('aria-hidden', 'true');
        field.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.append(field);
        field.select();
        try { copied = document.execCommand('copy'); }
        catch { /* Show failure below. */ }
        field.remove();
        button.focus();
      }
      button.textContent = copied ? 'Copied!' : 'Copy failed';
      button.setAttribute('aria-label', copied ? 'Code copied' : 'Could not copy code');
      button.dataset.state = copied ? 'copied' : 'failed';
      clearTimeout(reset);
      reset = setTimeout(() => {
        button.textContent = 'Copy code';
        button.setAttribute('aria-label', 'Copy code sample ' + number);
        delete button.dataset.state;
      }, 2400);
    });
  });
})();
