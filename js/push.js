/* E-Sefim — uygulama kapalıyken bildirim (Web Push)
   Cihaz aboneliği firmaya kaydedilir; zamanı gelen hatırlatmayı sunucu (push-send) gönderir, sw.js gösterir.
   js/config.js içindeki pushKey boşsa hiçbir şey değişmez: hatırlatmalar yalnızca uygulama açıkken gelir. */
(function () {
  const SS = window.SS, ui = SS.ui, key = (window.SS_CONFIG || {}).pushKey || '';
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const cloud = () => !!(key && SS.cloud && SS.cloud.enabled && SS.cloud.ws && SS.cloud.user);
  const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const P = (SS.push = { on: false, configured: () => cloud() });
  const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const current = async () => { const r = can() && (await navigator.serviceWorker.getRegistration()); return r ? r.pushManager.getSubscription() : null; };
  const save = (sub) => { const k = sub.toJSON().keys; return SS.cloud.rpc('save_push_subscription', { p_ws: SS.cloud.ws, p_endpoint: sub.endpoint, p_p256dh: k.p256dh, p_auth: k.auth }); };

  /** Açılışta: izin ve abonelik duruyorsa sunucudaki kaydı tazeler (hesap ya da firma değişmiş olabilir) */
  P.init = async () => {
    try { const sub = cloud() && Notification.permission === 'granted' && (await current()); if (!sub) return; await save(sub); P.on = true; } catch (e) { P.on = false; }
  };
  P.enable = async () => {
    if (!can()) throw new Error(ios ? 'iPhone’da önce Safari’de Paylaş → “Ana Ekrana Ekle” deyin, uygulamayı oradan açıp yeniden deneyin' : 'Bu tarayıcı kapalıyken bildirim desteklemiyor');
    if ((await Notification.requestPermission()) !== 'granted') throw new Error('Bildirim izni verilmedi. Tarayıcının site ayarlarından izin verebilirsiniz');
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('Uygulama henüz hazır değil; sayfayı yenileyip yeniden deneyin')), 8000))]);
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    await save(sub); P.on = true;
  };
  P.disable = async () => {
    const sub = await current(); P.on = false; if (!sub) return;
    try { await SS.cloud.rpc('delete_push_subscription', { p_endpoint: sub.endpoint }); } finally { await sub.unsubscribe().catch(() => {}); }
  };

  const local = SS.actions['set.notify'];
  SS.actions['set.notify'] = async (el) => {
    if (!cloud()) return local(el);
    const off = P.on; if (el) el.disabled = true;
    try { await (off ? P.disable() : P.enable()); ui.toast(off ? 'Bu cihazda bildirimler kapatıldı' : 'Bildirimler açık; uygulama kapalıyken de gelir', off ? 'info' : 'ok'); }
    catch (e) { ui.toast(SS.cloud.msg(e), 'bad'); }
    if (el) el.disabled = false; ui.rerender();
  };
})();
