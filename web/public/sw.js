// Deixa o app abrir sem internet: guarda a página e os arquivos do site.
// Os dados (Supabase) não passam por aqui; o próprio app cuida deles.
const CACHE = 'real-v3';
// Ícones e manifesto têm nome fixo. O JS, o CSS e as fontes têm nome novo a cada versão: são descobertos na
// instalação, lendo a página (JS e CSS) e o CSS (fontes).
const FIXOS = ['./manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

/** Guarda tudo de que o app precisa para abrir, já na instalação: uma única visita com rede basta. */
async function guardarTudo() {
  const cache = await caches.open(CACHE), aqui = self.location.origin;
  const pagina = await fetch('./', { cache: 'no-cache' });
  if (!pagina.ok || !ehPagina(pagina)) throw new Error('página indisponível');
  const html = await pagina.clone().text();
  await cache.put('./', pagina);
  const doSite = (ref, base) => { try { const u = new URL(ref, base); return u.origin === aqui ? u.href : null; } catch (e) { return null; } };
  // Essenciais: sem o JS e o CSS a página guardada não funciona, então a instalação falha e é tentada de novo depois.
  const essenciais = new Set(), extras = new Set(FIXOS.map((f) => doSite(f, self.registration.scope)));
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const u = doSite(m[1], self.registration.scope);
    if (u && /\.(js|css)(\?|$)/.test(u)) essenciais.add(u); else if (u && /\.(svg|png|webmanifest|woff2)(\?|$)/.test(u)) extras.add(u);
  }
  await Promise.all([...essenciais].map(async (u) => {
    const r = await fetch(u, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`arquivo indisponível: ${u}`);
    if (u.includes('.css')) for (const f of (await r.clone().text()).matchAll(/url\(\s*["']?([^"')]+\.woff2)["']?\s*\)/g)) { const w = doSite(f[1], u); if (w) extras.add(w); }
    await cache.put(u, r);
  }));
  // Fontes e ícones: se um faltar, o app abre do mesmo jeito (com a fonte do aparelho).
  await Promise.all([...extras].filter(Boolean).map(async (u) => { try { const r = await fetch(u); if (r.ok) await cache.put(u, r); } catch (e) { /* fica para a próxima visita */ } }));
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(guardarTudo());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // O endereço é dividido com o Aranda e o Manga, e o Cache Storage é um só para os três:
    // aqui só saem as versões antigas do próprio Real (prefixo "real-"). Cache de vizinho não é tocado.
    for (const key of await caches.keys()) if (key.startsWith('real-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
const ehPagina = (resp) => /^text\/html\b/i.test(resp.headers.get('content-type') || '');

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // Só o que é do Real: mesmo endereço E dentro da pasta dele (o escopo). O resto segue direto para a rede.
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      // Página: tenta a versão mais nova por até 3 s; sem rede (ou rede lenta), usa a guardada.
      try {
        const fresh = await Promise.race([fetch(req), timeout(3000)]);
        // Só a página do app toma o lugar da guardada: resposta boa E em HTML. Abrir o manifesto, um ícone ou outro arquivo
        // da pasta na barra de endereço também é "navegar"; guardado como página, o app abriria sem rede mostrando aquilo.
        if (fresh.ok && ehPagina(fresh)) cache.put('./', fresh.clone());
        return fresh;
      } catch {
        return (await cache.match('./', { ignoreVary: true })) ?? Response.error();
      }
    }
    // Demais arquivos têm nome único por versão: o que já está guardado nunca muda.
    // ignoreVary: o que foi guardado na instalação serve a qualquer pedido do mesmo endereço (o servidor manda "Vary").
    const hit = await cache.match(req, { ignoreVary: true });
    if (hit) return hit;
    const fresh = await fetch(req);
    if (fresh.ok) cache.put(req, fresh.clone());
    return fresh;
  })());
});
