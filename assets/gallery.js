(() => {
  const filters = [...document.querySelectorAll('[data-filter]')];
  const tours = [...document.querySelectorAll('[data-tour-filter]')];
  const cards = [...document.querySelectorAll('.work-grid > [data-field]')];
  const groups = [...document.querySelectorAll('[data-exhibition-card]')];
  const form = document.querySelector('.catalog-controls');
  const count = document.querySelector('[data-count]');
  const empty = document.querySelector('[data-empty]');
  const normalize = value => value.normalize('NFKC').toLocaleLowerCase();
  const entries = cards.map(card => ({ card, search: normalize(card.dataset.search), tags: JSON.parse(card.dataset.tags) }));
  let field = '', tour = '';
  function readURL() {
    const params = new URLSearchParams(location.search);
    tour = params.get('series') || '';
    if (!tours.some(link => link.dataset.tourFilter === tour)) tour = '';
    field = params.get('field') || '';
    if (!filters.some(item => item.dataset.filter === field)) field = '';
    for (const key of ['q', 'tag', 'status']) {
      const input = form.elements.namedItem(key);
      const value = params.get(key) || '';
      input.value = input.tagName === 'SELECT' && ![...input.options].some(option => option.value === value) ? '' : value;
    }
  }
  function writeURL() {
    const url = new URL(location.href);
    for (const [key, value] of [['field', field], ['series', tour], ...['q', 'tag', 'status'].map(key => [key, form.elements.namedItem(key).value])]) {
      if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
    }
    history.replaceState(null, '', url);
  }
  function apply() {
    const tokens = normalize(form.elements.namedItem('q').value).trim().split(/\s+/).filter(Boolean);
    const tag = form.elements.namedItem('tag').value;
    const status = form.elements.namedItem('status').value;
    const filtered = Boolean(field || tour || tag || status || tokens.length);
    let visible = 0;
    for (const group of groups) group.hidden = filtered;
    for (const entry of entries) {
      entry.card.hidden = Boolean((!filtered && entry.card.dataset.exhibitionMember) || (field && entry.card.dataset.field !== field)
        || (tour && entry.card.dataset.tour !== tour)
        || (tag && !entry.tags.includes(tag))
        || (status && entry.card.dataset.status !== status)
        || !tokens.every(token => entry.search.includes(token)));
      if (!entry.card.hidden) visible++;
    }
    for (const link of filters) {
      if (link.dataset.filter === field) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
      // Preserve all other criteria when changing field or opening a field in a new tab.
      const url = new URL(location.href);
      if (link.dataset.filter) url.searchParams.set('field', link.dataset.filter); else url.searchParams.delete('field');
      url.hash = 'works'; link.href = url.href;
    }
    for (const link of tours) {
      const id = link.dataset.tourFilter;
      const url = new URL(location.href);
      url.hash = 'works';
      link.hidden = !id && !tour;
      if (id) url.searchParams.set('series', id); else url.searchParams.delete('series');
      if (id && id === tour) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
      link.href = url.href;
    }
    count.textContent = `${filtered ? visible : cards.length} / ${cards.length} 作品`;
    empty.hidden = visible !== 0 || (!filtered && groups.length > 0);
  }
  form.hidden = false;
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', () => { writeURL(); apply(); });
  form.querySelector('[data-clear]').addEventListener('click', () => {
    field = tour = ''; form.reset(); writeURL(); apply();
  });
  window.addEventListener('popstate', () => { readURL(); apply(); });
  readURL(); apply();
  if (['field','q','tag','status'].some(key => new URLSearchParams(location.search).has(key))) document.querySelector('.catalog-filters').open = true;
})();
