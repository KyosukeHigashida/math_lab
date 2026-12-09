export const exhibitions = new Map([
  ['logic-worlds-and-statements', {
    title: '世界とことば',
    description: '図形を一つ変えると、どのことばが当てはまるだろう。色と形が作る小さな世界を触り、同じ絵を別のことばで眺めてみましょう。'
  }],
  ['propositional-logic', {
    title: '命題論理',
    description: '命題が成り立つ世界を眺める。証明を組み立て、ほどいてみる。命題同士の関係から、新しい形を見つける。論理という一つの数学を、四つの異なる視点から探索します。'
  }]
]);

export function groupExhibitions(works) {
  return [...exhibitions].flatMap(([id, info]) => {
    const members = works.filter(work => work.exhibition?.id === id)
      .sort((a, b) => a.exhibition.order - b.exhibition.order || a.id.localeCompare(b.id));
    return members.length ? [{ id, ...info, members }] : [];
  });
}
