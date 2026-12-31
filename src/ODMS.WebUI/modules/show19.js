window.show19 = (n, old) => {
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  $('pop18')?.remove();
  $('density').selectedIndex = 0;
  $('density').dispatchEvent(new Event('change'));
  if (old) {
    const legacy = n < 21 ? 'start' : n < 36 ? 'explore' : n < 56 ? 'editor' : n < 76 ? 'generator' : n < 85 ? 'batch' : n < 91 ? 'results' : 'evidence';
    const routes = ['start', 'explore', 'editor', 'generator', 'generator', 'batch', 'results', 'templates', 'evidence', 'lab'];
    setMode(null, n <= 100 ? legacy : routes[Math.floor((n - 101) / 10)]);
    return;
  }
  training.scene(n);
  window.scrollTo(0, 0);
};
