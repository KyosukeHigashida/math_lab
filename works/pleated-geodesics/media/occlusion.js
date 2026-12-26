// 面の各点から見える空の割合（0–z の36段階）。面は変わらないので、光線追跡の結果を値で持つ。
// 行は中心からの距離25段、列は一枚のひだ（角度 π/8）の17点。先頭が表、次が裏。
const table=[
 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxwxxxxxxxxxxxxxxxxwwwwwxxxxxxxxwwwvuvvvwwwxxxwwwvvvuttuuvwwwwwwwvuuttrsstuuvvvvvvuttsrpqrsstttuutttsrqpnpqrrsssstsssrqonlnopqqrrrrrqqponmjlnooppqqqppponljikmnnooopooonmmkigjllmmnnnnnmmmkjggikllmmmmmmmlkjiffhjklklllllklkjhffhjkkkllllllkkjiffijklllllllllkjhfgjkllmmmmmlmlkkifhjlmmmnnnnnnmmlkhilmnooopppoponmliknopprrrrrrqqponklpqrsstttttssrqolnqstuvvvvvvuussqnpsuvwwxxxxxxwvuspruvxxyyyzyyyywwur',
 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxwxxxxxxxxxxxxxxxwwwwwxxxxxxxxxxwwwuvwwwxxxxxxxxwwvutuuvwxxxxxxxwvvusrsuvwwxxxxxwwvtsrprtuvwxxxxxwvusrpnprtvwxxyxxwvtrpnloqsuvwxxxxvusqoljmpsuvwxxxwvtspnjilortvwxxxwvtrolihknqsuwxxxwusqnkhgjmqsuwxxxwusqmjffjmpruwxxxvurpmiffiloruvxxxvtroliffikortvxxxvtqnkifgiknqtvwxxvtqnkhghiknqtvxxxvtqmkihiikmqtvwxwvspmkjikkkmqsuwwwvspmkkkllknpsvwwwuspmklmnmlmpsuvwvuspmkmnpommpsuuvvtsomlnprpnnprstttsrpnnpr',
];
// 隣のひだは上下を裏返した同じ形なので、表と裏が入れ替わる。
export function openness(r,t,radius,back){
 const sector=Math.PI/8,k=Math.floor(t/sector+1e-9),row=table[(k+back)&1];
 const x=Math.max(0,Math.min(15.999,(t/sector-k)*16)),y=Math.min(23.999,r/radius*24);
 const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
 const at=(a,b)=>parseInt(row[b*17+a],36)/35;
 return (1-v)*((1-u)*at(i,j)+u*at(i+1,j))+v*((1-u)*at(i,j+1)+u*at(i+1,j+1));
}
