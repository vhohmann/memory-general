(() => {
  let lang = null;
  try {
    lang = localStorage.getItem("memory-boy-lang");
  } catch {
    /* storage unavailable */
  }
  if (lang !== "en") return;
  document.documentElement.lang = "en";
  document.title = "Page not found, Memory Boy";
  const copy = document.querySelector("main p");
  const link = document.querySelector("main a");
  if (copy) copy.textContent = "That address does not exist in Memory Boy.";
  if (link) link.textContent = "Back to the start";
})();
