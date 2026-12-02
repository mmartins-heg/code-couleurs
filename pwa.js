(() => {
  'use strict';
  if (!window.isSecureContext || location.protocol === 'file:' || window !== window.top) return;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(error => {
      console.warn('Le mode hors connexion de Code Couleurs est indisponible.', error);
    });
  }

  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;

  const guide = document.getElementById('install');
  const open = document.getElementById('install-open');
  const nativeInstall = document.getElementById('install-native');
  let installPrompt;

  open.hidden = false;
  open.addEventListener('click', () => guide.showModal());
  document.getElementById('install-close').addEventListener('click', () => guide.close());

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    nativeInstall.hidden = false;
  });

  nativeInstall.addEventListener('click', async () => {
    const prompt = installPrompt;
    if (!prompt) return;
    installPrompt = null;
    nativeInstall.hidden = true;
    document.getElementById('install-close').focus();
    try {
      await prompt.prompt();
    } catch (error) {
      console.warn('La demande d’installation est indisponible. Utilisez le menu du navigateur.', error);
    }
  });

  window.addEventListener('appinstalled', () => {
    if (guide.open) guide.close();
    open.hidden = true;
  });

  if (new URLSearchParams(location.search).get('installer') === '1') guide.showModal();
})();
