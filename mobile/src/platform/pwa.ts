/** Point the browser at the manifest and service worker so Add to Home Screen works. */

function addLink(rel: string, href: string): void {
  if (document.querySelector(`link[rel="${rel}"]`)) return;
  const link = document.createElement('link');
  link.rel = rel;
  link.href = new URL(href, document.baseURI).toString();
  document.head.append(link);
}

function addMeta(name: string, content: string): void {
  if (document.querySelector(`meta[name="${name}"]`)) return;
  const meta = document.createElement('meta');
  meta.name = name;
  meta.content = content;
  document.head.append(meta);
}

export function installWebApp(): void {
  if (typeof document === 'undefined') return;
  addLink('manifest', 'manifest.json');
  addLink('apple-touch-icon', 'apple-touch-icon.png');
  addMeta('apple-mobile-web-app-capable', 'yes');
  addMeta('mobile-web-app-capable', 'yes');
  addMeta('apple-mobile-web-app-title', 'HelperBot');
  addMeta('theme-color', '#16140f');
  if (!('serviceWorker' in navigator)) return;
  const script = new URL('sw.js', document.baseURI).toString();
  void navigator.serviceWorker.register(script).catch(() => undefined);
}
