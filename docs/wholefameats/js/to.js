// A page made to be shared (r/<recipe>/, calendar/, and a meal's older address under events/) hands a person on to the real one. Messages runs no script, so it
// stays here and reads this page's name and picture. calendar/?2026-12 goes to that year, month or day.
(() => {
  const when = location.search.slice(1), to = document.currentScript.dataset.to;
  location.replace(to + (to.endsWith("#/calendar") && /^\d{4}(-\d{2}){0,2}$/.test(when) ? "/" + when : ""));
})();
