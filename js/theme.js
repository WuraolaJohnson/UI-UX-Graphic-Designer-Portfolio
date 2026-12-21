/* Applies the saved/system theme before first paint (loaded in <head>, not deferred). */
(function () {
  var d = document.documentElement;
  d.classList.add('js');
  try {
    var t = localStorage.getItem('theme');
    if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    if (t === 'dark') d.classList.add('dark');
  } catch (e) {}
})();
