// The Save button on a feast's page under events/, the same star as a recipe's. The page is whole without it.
import { FEASTS } from "./lib.js";
import { starButton } from "./lists.js";

const place = document.getElementById("save");
const feast = FEASTS.find((e) => location.pathname.replace(/index\.html$/, "").endsWith("/" + e.href));
// no id: this phone still holds the site from before feasts could be saved, so there is no button until it has the new one
if (place && feast && feast.id) place.append(starButton(feast, { withText: true }));
