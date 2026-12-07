const filters = [...document.querySelectorAll("[data-filter]")];
const requested = new URLSearchParams(location.search).get("field") || "";
const active = filters.find((item) => item.dataset.filter === requested) ?? filters[0];
for (const item of filters) {
  if (item === active) item.setAttribute("aria-current", "true");
  else item.removeAttribute("aria-current");
}
for (const card of document.querySelectorAll(".work-grid > [data-field]"))
  card.hidden = active.dataset.filter !== "" && card.dataset.field !== active.dataset.filter;
