// The review surface is local to this dialog. No frames, new windows or host permission changes.
(() => {
  let host,
    opening = false,
    resume;
  function load(name) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = name;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }
  window.openReview19 = async () => {
    if (opening) return;
    if (host) {
      host.showModal();
      resume();
      return;
    }
    opening = true;
    try {
      if (!window.rc261Images) await load('rc261-images.js');
      if (!window.createReview19) await load('review19.js');
      host = document.createElement('dialog');
      host.id = 'review19';
      host.setAttribute('aria-label', 'Phase 2I · 隔離走查');
      document.body.append(host);
      host.showModal();
      resume = window.createReview19(host);
    } catch (e) {
      host?.remove();
      host = null;
      console.error(e);
      alert('無法開啟走查，請核對桌面版資源。');
    } finally {
      opening = false;
    }
  };
})();
