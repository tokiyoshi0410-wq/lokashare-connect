// GitHub Pages は frame-ancestors を付けられないため、フレーム内ならページを出さず読み込みも止める
if (window.top !== window.self) {
  window.stop();
  document.documentElement.style.display = 'none';
} else {
  document.documentElement.style.visibility = 'visible';
}
