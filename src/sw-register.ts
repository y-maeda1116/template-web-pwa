/**
 * Service Worker を登録し、新しい版に切り替わったら知らせる。
 *
 * 新しい sw.js は取得後すぐに有効になる（skipWaiting + clients.claim）。開いたままの画面は
 * 古いスクリプトで動いているため、再読み込みを促す。
 */
export function registerServiceWorker(onUpdated: () => void): void {
  // 開発サーバーでは登録しない（キャッシュが開発の邪魔になる）
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  // 初回の登録（それまで制御されていなかった）は更新として扱わない
  const hadController = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) onUpdated();
  });

  window.addEventListener('load', () => {
    // base: './' のため sw.js は相対パスで指定する
    navigator.serviceWorker.register('./sw.js').catch((err: unknown) => {
      console.warn('Service Worker の登録に失敗しました', err);
    });
  });
}
