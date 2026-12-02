// GitHub Pages は frame-ancestors を付けられないため、フレーム内ならページを出さない
if (window.top !== window.self) {
  document.documentElement.textContent = '';
} else {
  document.documentElement.style.visibility = 'visible';
}
