(() => {
  const root = document.documentElement;
  let storedTheme = null;
  try {
    storedTheme = localStorage.getItem("memory-boy-theme");
  } catch {
    /* storage unavailable */
  }
  const theme = storedTheme === "dark" ? "dark" : "light";
  root.dataset.theme = theme;
  const scheme = document.querySelector('meta[name="color-scheme"]');
  const color = document.querySelector('meta[name="theme-color"]');
  if (scheme) scheme.content = theme;
  if (color) color.content = theme === "light" ? "#f7f9fb" : "#101820";
})();
