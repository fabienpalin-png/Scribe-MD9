// Mini-site ScribeMD 9 - liens configurables, derniere version publiee, demande d'acces de test.
(function () {
  var cfg = window.MD8_SITE_CONFIG || {};
  var cloudUrl = String(cfg.cloudUrl == null ? '' : cfg.cloudUrl).replace(/\/+$/, '');
  var appUrl = String(cfg.appUrl == null ? '' : cfg.appUrl);
  var piUrl = String(cfg.piUrl == null ? '' : cfg.piUrl);

  function $(id) { return document.getElementById(id); }

  function setAppLink(el, url) {
    if (!el) return;
    if (url) {
      el.href = url;
      el.classList.remove('is-disabled');
    } else {
      el.href = '#';
      el.textContent = 'Bientôt disponible';
      el.classList.add('is-disabled');
    }
  }

  setAppLink($('top-open-app'), appUrl);
  setAppLink($('hero-open-app'), appUrl);
  setAppLink($('download-web'), appUrl);
  // Boutons PWA (Android / iOS) : pointent vers l'URL de l'app web.
  setAppLink($('download-android-pwa'), appUrl);
  setAppLink($('download-ios-pwa'), appUrl);
  var piLink = $('pi-link');
  if (piLink) {
    if (piUrl) piLink.href = piUrl;
    else { piLink.removeAttribute('href'); piLink.textContent = 'non configuré'; }
  }

  var downloads = cfg.downloads || {};
  document.querySelectorAll('[data-download]').forEach(function (el) {
    var key = el.getAttribute('data-download');
    var url = downloads[key];
    if (url) {
      el.href = url;
      el.textContent = 'Télécharger';
      el.classList.remove('is-disabled');
      el.setAttribute('target', '_blank');
      el.setAttribute('rel', 'noopener');
    } else {
      el.href = '#';
      el.classList.add('is-disabled');
      el.textContent = 'Bientôt disponible';
    }
  });

  // Choix de version (par defaut la plus recente publiee par le serveur cloud).
  var versionSelect = $('version-choix');
  var versionTexte = $('version-texte');
  var versionsList = []; // versions connues : [{version, build, notes, downloads:{windows,macos,...}}]
  var latestRelease = null;

  function updateVersionSelector() {
    if (!versionSelect) return;
    // Garde la selection si possible.
    var current = versionSelect.value;
    versionSelect.textContent = '';
    versionsList.forEach(function (v) {
      var opt = document.createElement('option');
      opt.value = v.version;
      opt.textContent = 'ScribeMD ' + v.version + (v.build ? ' · ' + v.build : '') + (v.notes ? ' — ' + String(v.notes).split('\n')[0] : '');
      versionSelect.appendChild(opt);
    });
    if (versionsList.length > 0) {
      versionSelect.value = versionsList.some(function (v) { return v.version === current; }) ? current : versionsList[0].version;
    }
    applyVersion();
  }

  function applyVersion() {
    if (!versionSelect) return;
    var selected = versionsList.filter(function (v) { return v.version === versionSelect.value; })[0] || versionsList[0];
    if (!selected) return;
    if (versionTexte) {
      versionTexte.textContent = selected.version ? 'Version sélectionnée : ' + selected.version + (selected.build ? ' (' + selected.build + ')' : '') : '';
    }
    document.querySelectorAll('[data-download]').forEach(function (el) {
      var key = el.getAttribute('data-download');
      var url = selected.downloads && selected.downloads[key] ? selected.downloads[key] : downloads[key];
      if (url) {
        el.href = url;
        el.textContent = 'Télécharger';
        el.classList.remove('is-disabled');
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener');
      } else {
        el.href = '#';
        el.classList.add('is-disabled');
        el.textContent = 'Bientôt disponible';
      }
      var card = el.closest('.download-card');
      if (card) {
        var vEl = card.querySelector('.dl-version');
        if (vEl) {
          vEl.textContent = url ? ('Version ' + selected.version) : '';
          vEl.classList.toggle('hidden', !url);
        }
      }
    });
    // Met à jour le bouton du hero s'il existe encore (une seule fois).
    var heroBtn = $('hero-download');
    if (heroBtn && selected.downloads && selected.downloads.windows) {
      heroBtn.href = selected.downloads.windows;
      heroBtn.textContent = 'Télécharger ScribeMD ' + selected.version;
    } else if (heroBtn && selected.download_url) {
      heroBtn.href = selected.download_url;
      heroBtn.textContent = 'Télécharger ScribeMD ' + selected.version;
    }
  }

  if (versionSelect) {
    versionSelect.addEventListener('change', applyVersion);
  }

  // Derniere version publiee par le serveur cloud (Pi/OVH).
  if (cloudUrl) {
    fetch(cloudUrl + '/update.php', { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (data) {
        if (!data || !data.version) return;
        var versionEl = $('latest-version');
        var notesEl = $('latest-notes');
        if (versionEl) versionEl.textContent = data.version + (data.build ? ' · ' + data.build : '');
        if (notesEl && data.notes) notesEl.textContent = '— ' + String(data.notes).split('\n')[0];
        latestRelease = data;
        // Remplace la liste des versions par celle du serveur (la plus récente d'abord).
        versionsList = [{
          version: data.version,
          build: data.build || '',
          notes: data.notes || '',
          download_url: data.download_url || '',
          downloads: {}
        }];
        if (data.download_url) {
          // Le serveur ne publie qu'une URL générique : on l'applique à Windows pour l'instant.
          versionsList[0].downloads.windows = data.download_url;
        }
        updateVersionSelector();
        // Un seul bouton « Télécharger » dans le hero : il pointe vers l'URL publiée.
        var heroBtn = $('hero-download');
        if (heroBtn && data.download_url) {
          heroBtn.href = data.download_url;
          heroBtn.setAttribute('target', '_blank');
          heroBtn.setAttribute('rel', 'noopener');
          heroBtn.textContent = 'Télécharger ScribeMD ' + data.version;
        }
      })
      .catch(function () {
        // Serveur injoignable (403/404) : la version configurée dans config.js reste utilisable.
        if (downloads && downloads.windows) {
          var m = String(downloads.windows).match(/ScribeMD_([0-9.]+)_/);
          versionsList = [{
            version: m ? m[1] : '9.0',
            build: '',
            notes: 'Version publiée sur le site',
            downloads: downloads
          }];
          updateVersionSelector();
        }
        if (versionTexte && versionsList.length === 0) {
          versionTexte.textContent = 'Version du serveur injoignable, téléchargement direct.';
        }
      });
  } else if (downloads && downloads.windows) {
    // Pas de serveur : version déduite de l'URL configurée.
    var m2 = String(downloads.windows).match(/ScribeMD_([0-9.]+)_/);
    versionsList = [{ version: m2 ? m2[1] : '9.0', build: '', notes: '', downloads: downloads }];
    updateVersionSelector();
  }

  // Intégration GitHub : liens et statistiques publiques du dépôt.
  var githubUrl = String(cfg.github || 'https://github.com/fabienpalin-png/Sribe-MD8').replace(/\/+$/, '');
  document.querySelectorAll('[data-github-link]').forEach(function (el) { el.href = githubUrl; });
  var ghMatch = githubUrl.match(/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?$/i);
  if (ghMatch && window.fetch) {
    fetch('https://api.github.com/repos/' + ghMatch[1] + '/' + ghMatch[2], { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (repo) {
        if (!repo) return;
        var stars = document.getElementById('gh-stars');
        var branch = document.getElementById('gh-branch');
        var updated = document.getElementById('gh-updated');
        if (stars && typeof repo.stargazers_count === 'number') stars.textContent = String(repo.stargazers_count);
        if (branch && repo.default_branch) branch.textContent = repo.default_branch;
        if (updated && repo.pushed_at) {
          try { updated.textContent = new Date(repo.pushed_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }); }
          catch (e) { updated.textContent = String(repo.pushed_at).slice(0, 10); }
        }
      })
      .catch(function () { /* statistiques GitHub optionnelles */ });
  }

  // Enregistrement du service worker PWA.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('service-worker.js')
      .then(function () { /* prêt pour l'installation comme application mobile */ })
      .catch(function () { /* le service worker est optionnel */ });
  }

  var form = $('access-form');
  if (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var status = $('access-status');
      var submit = $('access-submit');
      var name = $('req-name').value.trim();
      var email = $('req-email').value.trim();
      var message = $('req-message').value.trim();
      var website = form.querySelector('[name="website"]').value;
      if (!name || !email) {
        if (status) { status.textContent = 'Indiquez votre nom et votre adresse e-mail.'; status.className = 'form-status is-error'; }
        return;
      }
      if (status) { status.textContent = 'Envoi de la demande…'; status.className = 'form-status'; }
      if (submit) submit.disabled = true;
      var endpoint = (cloudUrl || '') + '/request.php';
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name: name, email: email, message: message, website: website })
      })
        .then(function (res) { return res.json().then(function (data) { return { ok: res.ok, data: data }; }); })
        .then(function (result) {
          if (result.ok && result.data && result.data.ok) {
            if (status) { status.textContent = result.data.message || 'Demande envoyée.'; status.className = 'form-status is-ok'; }
            form.reset();
          } else {
            if (status) { status.textContent = (result.data && (result.data.error || result.data.message)) || 'Envoi impossible.'; status.className = 'form-status is-error'; }
          }
        })
        .catch(function () {
          if (status) { status.textContent = 'Serveur de demande injoignable pour le moment.'; status.className = 'form-status is-error'; }
        })
        .then(function () { if (submit) submit.disabled = false; });
    });
  }
})();
