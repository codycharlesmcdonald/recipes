/* Runs in the page head, before anything draws. It picks the section from the address and marks a log with no
   scores yet, so neither the wrong section nor the wrong Scores page flashes on launch. It is a file of its own
   because the page's Content-Security-Policy allows no script written into the page itself. */
(function () {
  "use strict";
  var root = document.documentElement;
  var views = ["scores", "reports", "utilization", "learn", "protect", "fix", "settings"];
  var want = location.hash.slice(1).split("/")[0];
  root.setAttribute("data-view", views.indexOf(want) >= 0 ? want : "scores");
  var none = true;
  try {
    var saved = JSON.parse(localStorage.getItem("credit"));
    none = !(saved && Array.isArray(saved.scores) && saved.scores.length);
  } catch (e) {
    none = true;
  }
  if (none) root.classList.add("no-scores");
})();
