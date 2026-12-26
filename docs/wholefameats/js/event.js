// Save and Share on a meal's page under events/, the same buttons as a recipe's. The page is whole without them.
import { MEALS } from "./lib.js";
import { starButton, shareButton } from "./lists.js";

const place = document.getElementById("save");
const meal = MEALS.find((e) => location.pathname.replace(/index\.html$/, "").endsWith("/" + e.href));
// no id: this phone still holds the site from before meals could be saved, so there is no button until it has the new one
if (place && meal && meal.id) {
  const [share, said] = shareButton(meal.title, "");
  place.append(starButton(meal, { withText: true }), share);
  place.after(said);
}
