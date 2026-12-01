/* ============================================================
 * sw.js —— Service Worker 离线缓存
 * 学业绩点智能分析系统
 * 作用：云端部署后首次联网访问时缓存全部静态资源，
 *       之后断网也能打开页面；本地双击打开时不生效也不影响。
 * ============================================================ */

const CACHE_NAME = 'gpa-system-v1';

const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/core.js',
  './js/pdf-parser.js',
  './js/app.js',
  './vendor/chart.umd.min.js',
  './vendor/xlsx.full.min.js',
  './vendor/pdf.min.js',
  './vendor/pdf.worker.min.js'
];

/* 安装：预缓存所有静态资源。单个资源失败不至于让整个安装失败 */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(ASSETS.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

/* 激活：清掉旧版本缓存，保证代码更新后不会被旧缓存挡住 */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

/* 请求策略：网络优先，断网回缓存。
   在线时永远拿最新版本（答辩前改过代码也能立刻看到），
   离线时从缓存里取，页面照常打开和运行。 */
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => {
        // 断网后直接输入网址打开：导航请求回退到缓存的入口页
        if (cached) return cached;
        if (event.request.mode === 'navigate') return caches.match('./index.html');
        return null;
      }))
  );
});
