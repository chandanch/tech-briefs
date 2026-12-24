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

  const copyPaths = {
    copy: 'M8 4h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM4 8H3v11a2 2 0 0 0 2 2h11v-1',
    copied: 'M20 6 9 17l-5-5',
    failed: 'M6 6l12 12M18 6 6 18'
  };
  function showCopyState(button, state, number) {
    const labels = {
      copy: 'Copy code sample ' + number,
      copied: 'Code copied',
      failed: 'Could not copy code'
    };
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', copyPaths[state]);
    svg.append(path);
    button.replaceChildren(svg);
    button.setAttribute('aria-label', labels[state]);
    button.title = labels[state];
    if (state === 'copy') delete button.dataset.state;
    else button.dataset.state = state;
  }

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
    button.setAttribute('aria-live', 'polite');
    showCopyState(button, 'copy', number);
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
      showCopyState(button, copied ? 'copied' : 'failed', number);
      clearTimeout(reset);
      reset = setTimeout(() => showCopyState(button, 'copy', number), 2400);
    });
  });
})();