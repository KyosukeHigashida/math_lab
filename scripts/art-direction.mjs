export const concepts = {
  scientific: '精密図版', graphic: 'グラフィック', craft: '工芸', optical: '光学',
  sculptural: '彫刻', organic: '有機的造形', archive: '標本・収集', playful: '玩具',
};
export const themes = new Set(['salon', 'legacy']);
export const selectedTheme = 'salon';

export function validateArtDirection(art, workId) {
  if (art === undefined) return;
  const fail = message => { throw new Error(workId + ': artDirection ' + message); };
  const text = value => typeof value === 'string' && value.trim().length > 0;
  const known = id => typeof id === 'string' && Object.hasOwn(concepts, id);
  if (!art || !known(art.concept) || !text(art.rationale)) fail('には既知の concept と rationale が必要です');
  if (art.artworks === undefined && art.adopted === undefined) return;
  if (!Array.isArray(art.artworks) || art.artworks.length < 2) fail('比較には二つ以上の artwork が必要です');
  const ids = new Set();
  for (const artwork of art.artworks) {
    if (!artwork || typeof artwork.id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(artwork.id) || ids.has(artwork.id))
      fail('artwork.id は重複しないスラッグにしてください');
    if (!text(artwork.title) || !text(artwork.note) || !/^[a-f0-9]{40}$/i.test(artwork.baseline ?? ''))
      fail('各 artwork に title、note、比較元の40桁の baseline が必要です');
    if (artwork.concept !== undefined && !known(artwork.concept)) fail('artwork.concept が不明です');
    ids.add(artwork.id);
  }
  if (!ids.has(art.adopted)) fail('adopted に artwork.id を指定してください');
}
