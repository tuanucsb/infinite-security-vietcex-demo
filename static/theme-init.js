(function () {
  try {
    var params = new URLSearchParams(window.location.search || "");
    var urlTheme = params.get("theme");
    var saved = urlTheme === "light" || urlTheme === "dark" ? urlTheme : localStorage.getItem("color-scheme");
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.content = saved === "light" || saved === "dark" ? saved : "light dark";
    }
    if (saved === "light" || saved === "dark") {
      document.documentElement.dataset.theme = saved;
    }
  } catch (_) {}
})();
