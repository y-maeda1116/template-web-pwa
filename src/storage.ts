/**
 * localStorage の読み書き。
 *
 * 保存データは利用者の端末にあり、壊れていたり古い形式だったりすることがある。
 * 読むときは必ず検証し、合わなければ既定値に戻す（壊れたデータで画面が真っ白になる事故を防ぐ）。
 */

/** 保存キーの接頭辞。同じオリジンの他のアプリと衝突しないよう、アプリごとに固有にする */
export const STORAGE_PREFIX = 'template-web-pwa:';

export type Validator<T> = (value: unknown) => value is T;

/** 保存データを読む。無い・壊れている・形が違う・読めないときは fallback を返す */
export function load<T>(key: string, isValid: Validator<T>, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : fallback;
  } catch {
    // JSON が壊れている、またはストレージが使えない（プライベートモードなど）
    return fallback;
  }
}

/** 保存する。容量超過などで保存できなかったら false を返す（呼び出し側で利用者に伝える） */
export function save<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
