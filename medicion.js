/* Medición de visitas de dtsystem.com.ar. La misma receta que Aires:
   - Cloudflare Web Analytics carga siempre: no usa cookies ni identifica a nadie.
   - Google Analytics usa cookies: carga recién cuando la persona toca "Entendido",
     y la decisión queda guardada 180 días. Sin GA4_ID no se muestra ningún aviso.
   - Microsoft Clarity (mapa de calor y grabaciones del recorrido): también recién
     después de "Entendido". CLARITY_ID es el código del proyecto en clarity.microsoft.com;
     vacío, no carga nada. Lo que se escribe en los formularios Clarity lo tapa siempre. */
(function () {
  var CF_TOKEN = 'a6d136a211a044008a1ca1cdd63266f7';
  var GA4_ID = 'G-7H4HER19FW';
  var CLARITY_ID = 'zz7cn47hi8';
  // Con Clarity se vuelve a preguntar: quien ya había aceptado no aceptó que se grabe su recorrido.
  var CLAVE = CLARITY_ID ? 'dt-cookies-2' : 'dt-cookies';
  var DIAS = 180;

  // En local no se mide: ensuciaría los números con las pruebas.
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === 'file:';

  // Medidor propio (sin cookies): cada página vista y cada clic que sale del sitio.
  // text/plain para que sendBeacon no pida preflight. Solo en el dominio real.
  var MEDIDOR = 'https://visitas.dtsystem.com.ar/v';
  if (/^(www\.)?dtsystem\.com\.ar$/.test(location.hostname)) {
    var medir = function (d) {
      try {
        d.l = navigator.language || '';
        if (navigator.webdriver) d.w = 1;
        var cuerpo = JSON.stringify(d);
        if (!(navigator.sendBeacon && navigator.sendBeacon(MEDIDOR, new Blob([cuerpo], { type: 'text/plain' })))) {
          fetch(MEDIDOR, { method: 'POST', body: cuerpo, keepalive: true, mode: 'no-cors' }).catch(function () {});
        }
      } catch (e) { /* el medidor nunca rompe la página */ }
    };
    var vino = document.referrer && new URL(document.referrer).hostname.replace(/^www\./, '') === 'dtsystem.com.ar';
    medir(vino ? { t: 'vista', r: location.pathname, i: 1 } : { t: 'vista', r: location.pathname, o: document.referrer });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || !/^https?:/.test(a.href)) return;
      var u = new URL(a.href, location.href);
      if (u.hostname.replace(/^www\./, '') !== 'dtsystem.com.ar') medir({ t: 'salida', r: location.pathname, d: u.href });
    }, true);
  }

  if (CF_TOKEN && !local) {
    var cf = document.createElement('script');
    cf.defer = true;
    cf.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    cf.setAttribute('data-cf-beacon', JSON.stringify({ token: CF_TOKEN }));
    document.head.appendChild(cf);
  }

  if (!GA4_ID) return;

  function leer() {
    try {
      var v = JSON.parse(localStorage.getItem(CLAVE) || 'null');
      return v && v.hasta > Date.now() ? v.ok : null;
    } catch (e) { return null; }
  }
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify({ ok: true, hasta: Date.now() + DIAS * 864e5 })); } catch (e) {}
  }

  function cargarGA() {
    if (cargarGA.hecho || local) return;
    cargarGA.hecho = true;
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA4_ID);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA4_ID);
  }

  function cargarClarity() {
    if (!CLARITY_ID || cargarClarity.hecho || local || navigator.webdriver) return;
    cargarClarity.hecho = true;
    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    // Permiso para medir, no para publicidad.
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.clarity.ms/tag/' + encodeURIComponent(CLARITY_ID);
    document.head.appendChild(s);
  }
  function medirConPermiso() { cargarGA(); cargarClarity(); }

  if (leer()) { medirConPermiso(); return; }

  var PRIV = 'https://www.microsoft.com/privacy/privacystatement';
  var TXT = CLARITY_ID ? {
    es: { t: 'Uso cookies de Google y Microsoft Clarity para <b>ver cómo se recorre la página</b>. <a href="' + PRIV + '" target="_blank" rel="noopener">Privacidad</a>', b: 'Entendido' },
    en: { t: 'I use Google and Microsoft Clarity cookies to <b>see how the page is browsed</b>. <a href="' + PRIV + '" target="_blank" rel="noopener">Privacy</a>', b: 'Got it' }
  } : {
    es: { t: 'Al navegar por este sitio <b>aceptás el uso de cookies</b> para mejorar tu experiencia.', b: 'Entendido' },
    en: { t: 'By browsing this site <b>you accept the use of cookies</b> to improve your experience.', b: 'Got it' }
  };

  function montar() {
    var en = (document.documentElement.lang || '').indexOf('en') === 0;
    var x = en ? TXT.en : TXT.es;
    var ck = document.createElement('div');
    ck.className = 'ck';
    ck.setAttribute('role', 'region');
    ck.setAttribute('aria-label', en ? 'Cookies' : 'Aviso de cookies');
    ck.innerHTML = '<p class="ck-t">' + x.t + '</p><button type="button" class="ck-ok">' + x.b + '</button>';
    document.body.appendChild(ck);
    setTimeout(function () { ck.classList.add('is-on'); }, 600);
    ck.querySelector('.ck-ok').addEventListener('click', function () {
      guardar();
      medirConPermiso();
      ck.classList.remove('is-on');
      setTimeout(function () { ck.remove(); }, 400);
    });
  }

  if (document.body) montar();
  else document.addEventListener('DOMContentLoaded', montar);
})();
