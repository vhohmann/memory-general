(() => {
  const root = document.documentElement;
  let storedTheme = null;
  try {
    storedTheme = localStorage.getItem("memory-boy-theme");
  } catch {
    /* storage unavailable */
  }
  const theme = storedTheme === "light" ? "light" : "dark";
  if (theme === "light") root.dataset.theme = "light";
  const scheme = document.querySelector('meta[name="color-scheme"]');
  const color = document.querySelector('meta[name="theme-color"]');
  if (scheme) scheme.content = theme;
  if (color) color.content = theme === "light" ? "#ffffff" : "#000000";
})();
