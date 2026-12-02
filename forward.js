// サイトルート: Supabase の確認メール等の戻り先 (site_url) に来たら、query / hash をそのままアプリ (lokashare://) へ転送する。
// トークンは解析も保存もしない (supabase-js を読み込まない)。<head> の先頭で同期実行する。
(function () {
  if (window.top !== window.self) {
    window.stop();
    document.documentElement.style.display = 'none';
    return;
  }
  var tail = location.search + location.hash;
  var hasTail = tail.length > 0;
  var target = 'lokashare://' + tail;
  if (hasTail) location.replace(target);
  document.addEventListener('DOMContentLoaded', function () {
    document.getElementById(hasTail ? 'forwarding' : 'static').hidden = false;
    if (hasTail) document.getElementById('open-app').href = target;
  });
})();
