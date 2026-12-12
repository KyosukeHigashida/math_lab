export const exhibitions = new Map([
  ['social-dynamics', {
    title: '社会の力学',
    description: '近くの声に耳を傾ける。居場所を移す。隣の変化に応じる。小さな局所ルールが、意見・街・連鎖・リズムのどこに現れるかを、四つの抽象実験で探ります。'
  }],
  ['logic-worlds-and-statements', {
    title: '世界とことば',
    description: '図形を一つ変えると、どのことばが当てはまるだろう。色と形が作る小さな世界を触り、同じ絵を別のことばで眺めてみましょう。'
  }],
  ['propositional-logic', {
    title: '命題論理',
    description: '命題が成り立つ世界を眺める。証明を組み立て、ほどいてみる。命題同士の関係から、新しい形を見つける。論理という一つの数学を、四つの異なる視点から探索します。'
  }],
  ['crystals-of-chance', {
    title: '偶然が彫る結晶',
    representative: 'lozenge-arctic-curve',
    description: '箱を積み、菱形を返し、模様の縁を拡大する。小さな選択が作る結晶を、立体・経路・粒子・代数曲線の姿でたどります。'
  }],
  ['curvature-anatomy', {
    title: '曲率の解剖学（Anatomy of Curvature）',
    representative: 'holonomy-memory',
    description: '矢印を一周させ、空間を斜めに切り、光の束を通す。同じ場所の曲がり方が、観測する方向や集め方によってどう現れるかをたどります。'
  }],
  ['fourier-analysis', {
    title: 'Fourier ― 移動、対称性、スペクトル',
    description: '矢印の列をずらし、回して重ねる。円周に点を足し、その円周を開いていく。四つの作品で、移動と波のかたちの関係をたどります。'
  }]
]);

export function groupExhibitions(works) {
  return [...exhibitions].flatMap(([id, info]) => {
    const members = works.filter(work => work.exhibition?.id === id)
      .sort((a, b) => a.exhibition.order - b.exhibition.order || a.id.localeCompare(b.id));
    return members.length ? [{ id, ...info, members }] : [];
  });
}
