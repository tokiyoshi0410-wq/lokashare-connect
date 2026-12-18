// LokaShare AI 秘書連携: OAuth 同意ページ (ビルド工程なし)。
// Supabase の OAuth 2.1 サーバーがこのページへ ?authorization_id=... で飛ばしてくる。
// 動的な文字列 (クライアント名など) は DCR で攻撃者が決められるので textContent だけで描画する。
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.105.1';

// URL と anon key は公開値 (アプリにも埋め込み済み)。service key は絶対に置かない。
const ENVS = {
  prod: {
    url: 'https://ijsabgtagtyxdkdzapcx.supabase.co',
    anon: 'sb_publishable_UnI-4eUF3E_XZ4TEKA8GYg_tfgNu9RX',
  },
  staging: {
    url: 'https://apkosqorzywyuyblwqub.supabase.co',
    anon: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFwa29zcW9yenl3eXV5Ymx3cXViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNzIyMTUsImV4cCI6MjExMTc0ODIxNX0.5wBLb74PO8tAR1ysUyxWreY_3G0PlcamsVWlBKxQGgU',
  },
};

// 他サイトの iframe に埋め込まれていたら何もしない (GitHub Pages は frame-ancestors を付けられない)
if (window.top !== window.self) throw new Error('framed');

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// 環境はページ側の <meta name="lokashare-env"> で決める (URL パラメータでは切り替えられない)。
// 本番ページ (consent/) は meta なし = 本番、検証ページ (consent-staging/) だけ staging。
const envName = document.querySelector('meta[name="lokashare-env"]')?.content === 'staging' ? 'staging' : 'prod';
const isStaging = envName === 'staging';
const cfg = ENVS[envName];

const supabase = createClient(cfg.url, cfg.anon, {
  auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: true, storage: window.sessionStorage, storageKey: `lokashare-connect-${envName}` },
});

const authorizationId = params.get('authorization_id');

// 許可してよい戻り先。DCR では誰でも「Claude」を名乗るクライアントを登録できるので、名前ではなく戻り先で判定する。
// claude.ai / claude.com (Web・スマホ・Desktop のコネクタ)、Muse のコネクタの戻り先 (完全一致)、手元の PC (localhost) だけ。
// localhost に返る認可コードは本人の PC にしか届かないので、攻撃者の得にならない。
const TRUSTED_REDIRECT_HOSTS = ['claude.ai', 'claude.com'];
// Muse (agent.meta.ai) は本番で実際に登録された戻り先 1 本だけを許す (ホスト全体は許さない)
const TRUSTED_REDIRECT_URIS = ['https://agent.meta.ai/api/hatch/oauth/callback'];
function isTrustedRedirect(uri) {
  let u;
  try { u = new URL(uri); } catch { return false; }
  if (u.protocol === 'https:' && TRUSTED_REDIRECT_HOSTS.includes(u.hostname)) return true;
  if (u.protocol === 'https:' && !u.search && !u.hash && TRUSTED_REDIRECT_URIS.includes(u.origin + u.pathname)) return true;
  return u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
}

function show(id) {
  for (const s of ['loading', 'login', 'consent']) $(s).hidden = s !== id;
}
function fail(msg) {
  show(null);
  const e = $('error');
  e.textContent = msg;
  e.hidden = false;
}
// ログイン失敗: フォームを残したまま (同じ authorization_id で) 再試行できるようにする
function loginFail(msg) {
  show('login');
  const e = $('error');
  e.textContent = msg;
  e.hidden = false;
}

// 同 origin の他ページの JS からセッションを読まれないよう、遷移の前に必ずローカルのセッションを消す
// (scope:'local' はこのブラウザのセッションだけ。他の端末のセッションは切れない)
async function go(url) {
  let u;
  try { u = new URL(url); } catch { return fail('戻り先の URL が不正です。'); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return fail('戻り先の URL が不正です。');
  try { await supabase.auth.signOut({ scope: 'local' }); } catch {}
  location.replace(u.href);
}

async function start() {
  if (isStaging) $('staging-badge').hidden = false;
  if (!authorizationId) return fail('接続リクエストの ID がありません。AI アプリからもう一度接続を始めてください。');

  const { data: sess } = await supabase.auth.getSession();
  if (!sess.session) return showLogin();

  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
  if (error || !data) return fail('接続リクエストを確認できませんでした。有効期限が切れた可能性があります。AI アプリからもう一度接続を始めてください。');
  // 以前に同意済みの場合は authorization_id が無く redirect_url だけが返る
  if (!('authorization_id' in data)) return go(data.redirect_url);

  if (!isTrustedRedirect(data.redirect_uri)) {
    return fail('この接続は許可できません。LokaShare の AI 連携は Claude (claude.ai) と Muse からだけ使えます。心当たりのない接続なら、このページを閉じてください。');
  }
  try { $('redirect-host').textContent = new URL(data.redirect_uri).host; } catch { $('redirect-host').textContent = '(不明)'; }
  $('client-name').textContent = data.client?.name || '(名前なしのアプリ)';
  $('who').textContent = sess.session.user.email || '';
  show('consent');
}

function showLogin() {
  show('login');
  // 検証環境は Google / Apple 未設定なのでパスワード入力だけ。本番は Google・Apple・メール / パスワード
  $('google').hidden = isStaging;
  $('apple').hidden = isStaging;
  $('pw-form').hidden = false;
}

$('google').addEventListener('click', async () => {
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href } });
  if (error) loginFail('Google ログインを開始できませんでした。もう一度お試しください。');
});

// アプリの「Apple でサインイン」と同じアカウントになる (Services ID をアプリの App ID にまとめて登録してあるため)
$('apple').addEventListener('click', async () => {
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'apple', options: { redirectTo: location.href } });
  if (error) loginFail('Apple ログインを開始できませんでした。もう一度お試しください。');
});

$('pw-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const { error } = await supabase.auth.signInWithPassword({ email: $('email').value, password: $('password').value });
  if (error) return loginFail('ログインできませんでした。メールアドレスとパスワードを確かめて、もう一度お試しください。');
  $('error').hidden = true;
  show('loading');
  start();
});

async function decide(kind) {
  $('approve').disabled = $('deny').disabled = true;
  const oauth = supabase.auth.oauth;
  const { data, error } = kind === 'approve'
    ? await oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
    : await oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true });
  if (error || !data?.redirect_url) {
    $('approve').disabled = $('deny').disabled = false;
    $('error').textContent = '処理に失敗しました。もう一度お試しください。';
    $('error').hidden = false;
    return;
  }
  go(data.redirect_url);
}
$('approve').addEventListener('click', () => decide('approve'));
$('deny').addEventListener('click', () => decide('deny'));

start().catch(() => fail('予期しないエラーが起きました。'));
