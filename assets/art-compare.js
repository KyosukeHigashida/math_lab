const panel = document.querySelector('[data-art-comparison]');
const work = document.querySelector('[data-example]');
const details = panel.querySelectorAll('[data-variant-note]');
const picker = panel.querySelector('select');
const current = panel.querySelector('output');

function show(id) {
  const choice = [...picker.options].find(option => option.value === id);
  if (!choice) return;
  picker.value = id;
  work.dataset.artwork = id;
  work.dataset.artConcept = choice.dataset.concept;
  for (const note of details) note.hidden = note.dataset.variantNote !== id;
  current.textContent = choice.textContent;
}

panel.querySelector('fieldset').disabled = false;
picker.addEventListener('change', () => show(picker.value));
panel.querySelector('[data-restore-art]').addEventListener('click', () => show(panel.dataset.artComparison));
show(picker.value);
