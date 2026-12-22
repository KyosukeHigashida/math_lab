// Normalize optional catalog fields without rewriting any work.json.
export const STATUS = { unspecified: '未記載', prototype: '試作', 'in-progress': '制作中', complete: '制作完了' };
export const AI = { unverified: 'AI検証：未記録', passed: 'AI検証：成功', partial: 'AI検証：一部', failed: 'AI検証：失敗' };
export const AUTHOR = { unreviewed: '著者：未評価', reviewed: '著者：鑑賞済み', approved: '著者：承認済み', 'changes-requested': '著者：修正希望' };
export function normalizeWorkMetadata(input, id) {
  const fail = message => { throw Error(`${id}: ${message}`); };
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('work.json はオブジェクトにしてください');
  const work = { ...input };
  for (const key of ['title', 'field', 'description', 'action', 'date']) {
    if (typeof work[key] !== 'string' || !work[key].trim()) fail(`${key} を入力してください`);
    work[key] = work[key].trim();
  }
  const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && new Date(value + 'T00:00:00Z').toJSON()?.slice(0, 10) === value;
  if (!validDate(work.date)) fail('date は実在する YYYY-MM-DD 形式にしてください');
  if (work.tone !== undefined && !['sage', 'sand', 'blue'].includes(work.tone)) fail('tone は sage / sand / blue から選んでください');
  function list(value, key) {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.some(v => typeof v !== 'string' || !v.trim())) fail(`${key} は空でない文字列の配列にしてください`);
    return [...new Set(value.map(v => v.trim()))];
  }
  // Existing concepts/structures become discoverable without editing works.
  work.tags = work.tags === undefined
    ? [...new Set([...list(work.concepts, 'concepts'), ...list(work.structures, 'structures')])]
    : list(work.tags, 'tags');
  work.prerequisites = list(typeof work.prerequisites === 'string' ? (work.prerequisites.trim() ? [work.prerequisites] : []) : work.prerequisites, 'prerequisites');
  work.relatedWorks = list(work.relatedWorks, 'relatedWorks');
  if (work.status === undefined) work.status = 'unspecified';
  if (typeof work.status !== 'string' || !Object.hasOwn(STATUS, work.status)) fail('status は prototype / in-progress / complete から選んでください');
  function assessment(value, labels, fallback, key) {
    if (value === undefined) return { status: fallback };
    if (!value || typeof value !== 'object' || Array.isArray(value) || typeof value.status !== 'string' || !Object.hasOwn(labels, value.status)) fail(`${key}.status が不正です`);
    if (value.date !== undefined && !validDate(value.date)) fail(`${key}.date が不正です`);
    if (value.status !== fallback && !validDate(value.date)) fail(`${key} の記録には date が必要です`);
    if (value.note !== undefined && typeof value.note !== 'string') fail(`${key}.note は文字列にしてください`);
    if (key === 'aiValidation' && value.status !== fallback && !/^[a-f0-9]{40}$/i.test(value.revision ?? '')) fail('aiValidation の記録には検証した40桁の revision が必要です');
    return { ...value };
  }
  work.aiValidation = assessment(work.aiValidation, AI, 'unverified', 'aiValidation');
  work.authorReview = assessment(work.authorReview, AUTHOR, 'unreviewed', 'authorReview');
  return work;
}

// An empty result means the work has all three parts of the reading experience.
const missingReadingFields = work => ['introduction', 'interpretation', 'mathematicalBackground']
  .filter(key => work[key] === undefined);

export function validateWorkReading(work, id) {
  const missing = missingReadingFields(work);
  const fail = message => { throw Error(`${id}: ${message}`); };
  const text = value => typeof value === 'string' && Boolean(value.trim());
  if (missing.length) fail(`鑑賞文章が未記載です (${missing.join(', ')})`);
  if (work.introduction !== undefined && !text(work.introduction))
    fail('introduction は空でない文字列にしてください');
  if (work.interpretation !== undefined && (!Array.isArray(work.interpretation)
    || !work.interpretation.length || !work.interpretation.every(text)))
    fail('interpretation は空でない段落の配列にしてください');
  const validBlock = block => text(block)
    || (block && typeof block === 'object' && Object.keys(block).length === 1 && Object.hasOwn(block, 'tex') && text(block.tex));
  if (work.mathematicalBackground !== undefined && (!Array.isArray(work.mathematicalBackground)
    || !work.mathematicalBackground.length || !work.mathematicalBackground.every(section => section
      && text(section.heading) && Array.isArray(section.paragraphs) && section.paragraphs.some(text)
      && section.paragraphs.every(validBlock))))
    fail('mathematicalBackground は見出しと段落を持つ節の配列にしてください。数式は {tex} で指定できます');
}
