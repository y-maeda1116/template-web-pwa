import './style.css';
import { mountApp } from './app';
import { registerServiceWorker } from './sw-register';

const root = document.getElementById('app');
if (!root) {
  throw new Error('マウント先 #app が見つかりません');
}
mountApp(root);

registerServiceWorker(() => {
  const banner = document.createElement('div');
  banner.className = 'update-banner';
  banner.setAttribute('role', 'status');
  const reload = document.createElement('button');
  reload.type = 'button';
  reload.textContent = '再読み込み';
  reload.addEventListener('click', () => location.reload());
  banner.append('新しいバージョンがあります。', reload);
  document.body.append(banner);
});
