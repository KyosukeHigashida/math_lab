export const exhibitions = new Map([
  ['social-dynamics', {
    title: '社会の力学',
    question: '隣の人に合わせるうちに、集団はどう変わる？',
    description: '意見の近い人の声を聞く。近所の様子を見て引っ越す。一人ひとりが身近な相手に応じて動くとき、集団にどんな模様やリズムが生まれるでしょう。'
  }],
  ['logic-worlds-and-statements', {
    title: '世界とことば',
    question: '色を一つ変えると、どの文が絵に合う？',
    description: '「赤いものはすべて円だ」。絵を一か所変えると、この文はまだ当てはまるでしょうか。今度は文をそのままに、条件に合う絵を作ってみましょう。'
  }],
  ['propositional-logic', {
    title: 'ことばと証明',
    question: '「ならば」を、丸と三角でどう描く？',
    description: '「丸に色がついていたら、三角にも色がついている」。この約束を守っている絵はどれでしょう。丸や三角をつないで証明を組み立て、どの枝が結論に必要かをたどります。'
  }],
  ['crystals-of-chance', {
    title: '偶然が彫る結晶',
    representative: 'lozenge-arctic-curve',
    question: '箱を積み替えるうちに、どんな輪郭が現れる？',
    description: '箱の山を斜めから見ると、菱形の敷き詰めが現れます。箱を一つ動かしたときの変化を追い、やがて模様が動き続ける場所と、ほとんど動かない場所の境目に目を移します。'
  }],
  ['curvature-anatomy', {
    title: '曲率の解剖学（Anatomy of Curvature）',
    representative: 'holonomy-memory',
    question: '矢印を一周運ぶと、向きは元に戻る？',
    description: '一周して戻った矢印の向き、並んで進む光の束の広がり、同じ半径の球の体積。測り方を変えると、空間の曲がり方のどこまでが見えるでしょう。'
  }],
  ['fourier-analysis', {
    title: 'Fourier ― 移動、対称性、スペクトル',
    question: '矢印を回すだけで、隣にずらした形を作れる？',
    description: '円周に並ぶ矢印を、隣へ一つずつ送ります。根元を動かさずに矢印を回すと、同じ配置を作れるでしょうか。点の並びから円周へ、円周から直線へと舞台を広げ、波の重なりをたどります。'
  }]
]);

export function groupExhibitions(works) {
  return [...exhibitions].flatMap(([id, info]) => {
    const members = works.filter(work => work.exhibition?.id === id)
      .sort((a, b) => a.exhibition.order - b.exhibition.order || a.id.localeCompare(b.id));
    return members.length ? [{ id, ...info, members }] : [];
  });
}
