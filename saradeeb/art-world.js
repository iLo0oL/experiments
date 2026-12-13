'use strict';
/* سراديب: رسومات العالم — بلاط الأدوار الأربعة، الأغراض، المقذوفات، الغنائم، المؤثرات، أيقونات الواجهة وأيقونة التطبيق.
   بيانات فقط: كل رسمة شبكة حروف من لوحة ألوان art.js ('.' شفاف). الحرفين 1 و 2 ما ينستخدمون هنا (لون اللاعب للأبطال بس).

   Anchors (Art.get(name).ax/ay). Everything not listed here keeps the default bottom-centre (w>>1, h):
   • tiles <theme>_floor / wall_top / wall_face / pit_edge / pit_in / spikes / deco, stairs  16×16, bottom-centre
       → draw a tile at (tx*16 + 8, ty*16 + 16). wall_face already contains a strip of wall top in its upper rows.
   • <theme>_pillar 16×24, bottom-centre → same call; it overlaps the tile above by 8 px. Transparent around the column,
       so draw the floor tile first.
   • torch 16×16 bottom-centre: made to sit on a wall_face tile (same call as a tile).
   • portal 24×16 centre (12, 8): a rune circle lying on the ground, draw at the spawn point.
   • p_* projectiles: centre anchor (they are rotated around it), pointing right.
   • coin / gem / heart: bottom-centre, 1 px of ground contact (no baked shadow).
   • fx_slash 32×48, anchor (0, 24) = the swing origin: draw at the attacker's centre with rot = aim.
   • fx_boom 32×32, fx_puff 16×16, fx_spark 16×16, fx_heal 16×16, fx_shadow 16×8, fx_aura 28×14: centre anchor.
   • fx_meteor 16×32 bottom-centre: falls straight down, the bottom of the rock is the impact point.
   • ic_* 16×16, emote_* 16×16 (speech bubble included, tail at the bottom-centre), app_icon 32×32: bottom-centre.
   ic_heart is both the «قلب أكبر» upgrade icon and the HUD heart.
*/
(() => {
const SRD = (globalThis.SRD = globalThis.SRD || {});
const def = SRD.Art.def;

/* ───── أطلال الرمل · ruins (warm sandstone) ───── */
def('ruins_floor', { w: 16, h: 16, frames: [`
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzSSzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzz
  zzzzzzzzzzzzzzzz
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzqzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  qqqqqqzzzqqqqqqq`, `
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzSSzzzzzzzzzzq
  zzzzzzzzzzqzzzzq
  zzzzzzzzzzzqzzzq
  zzzzzzzzzzzqqzzz
  zzzzzzzzzzzzzqqq
  zzzzzzSSzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzqzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  qqqqqqzzzqqqqqqq`, `
  zzzzzzzqzzzzzzzq
  zzzzzzzqzzzzzzzq
  zzzzzzzqzzzzzzzq
  zzzzzzzqzzzzzzzq
  zzzzzzzqzzzzzzzq
  zzzzzzzzqzzzzzzq
  zzzzzzzzqzzzzzzz
  zzzzzzzzqzzzzzqz
  zzzzzzzzqzzzzzzq
  zzSSzzzzqzzzzzzq
  zzzzzzzzqzzzzzzq
  zzzzzzzqzzzzzzzq
  zzzzzzzqzzzzzzzq
  zzzzzzzqzzzzzzzq
  zzzzzzzqzzzzzzzq
  qqqqqqqqqqqqqqqq`, `
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  zzzzzzSSSSzzzzzq
  zzzzSSSSSSSSzzzz
  zzzSSSSSSSSSSzzz
  zzzSSSSSSSSSSSzq
  zzzzSSSSSSSSSzzq
  zzzzzzSSSSSzSzzq
  zzzzzzzzSSSzzzzq
  zzzzzzzzzzzzzzzq
  zzqzzzzzzzzzzzzq
  zzzzzzzzzzzzzzzq
  qqqqqqzzzqqqqqqq`] });
def('ruins_wall_top', { w: 16, h: 16, frames: [`
  mmmmmmmmmmmmmmmU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  UUUUUUUUUUUUUUUU`, `
  mmmmmmmmmmmmmmmU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuUUuuuuuuuuU
  muuuUmuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuUuuuuU
  muuuuuuuuuuUUuuU
  muuuuuuuuuuuuUuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  muuuuuuuuuuuuuuU
  UUUUUUUUUUUUUUUU`] });
def('ruins_wall_face', { w: 16, h: 16, frames: [`
  uuuuuuuuuuuuuuuU
  uuuuuuuuuuuuuuuU
  uuuuuuuuuuuuuuuU
  mmmmmmmmmmmmmmmm
  DDDDDDDDDDDDDDDD
  uuUUUUUDuuUUUUUD
  UUUUUUUDUUUUUUUD
  UUUUUUUDUUUUUUUD
  UUUUUUUDUUUUUUUD
  DDDDDDDDDDDDDDDD
  UUUDuuUUUUUDuuUU
  UUUDUUUUUUUDUUUU
  UUUDUUUUUUUDUUUU
  UUUDUUUUUUUDUUUU
  DDDDDDDDDDDDDDDD
  kkkkkkkkkkkkkkkk`, `
  uuuuuuuuuuuuuuuU
  uuuuuuuuuuuuuuuU
  uuuuuuuuuuuuuuuU
  mmmmmmmmmmmmmmmm
  DDDDDDDDDDDDDDDD
  uuUUUUUDuuUUUUUD
  UUUUUUUDUUDUUUUD
  UUUUUUUDUDDUUUUD
  UUUUUUUDUUUUUUUD
  DDDDDDDDDDDDDDDD
  UUUDuuUUUUUDuuUU
  UUUDUUDUUUUDUUUU
  UUUDUUDDUUUDUUUU
  UUUDUUUUUUUDUUUU
  DDDDDDDDDDDDDDDD
  kkkkkkkkkkkkkkkk`] });
def('ruins_pillar', { w: 16, h: 24, frames: [`
  ................
  ................
  ..DDDDDDDDDDDD..
  .DxxxxxxxxxxzzD.
  .DxzzzzzzzzzzmD.
  .DxzzzzzzzzzmmD.
  .DzzzzzzzzzmmmD.
  .DDDDDDDDDDDDDD.
  .DzmmmmuuuuuUUD.
  .DDDDDDDDDDDDDD.
  ..DDmuuuuuUUDD..
  ..DzxzmzmuuUUD..
  ..DzxzmzmuuUUD..
  ..DzxzmzmuuUUD..
  ..DzxzmzmuuUUD..
  ..DzxzmzmuuUUD..
  ..DzxzmzmuuUUD..
  ..DzxzmzmuuUUD..
  ..DzxzmzmuuUUD..
  .DDxzzmmmuuUUDD.
  .DxzzmmmuuuuUUD.
  .DzzmmmuuuuuUUD.
  .DDDDDDDDDDDDDD.
  ..kkkkkkkkkkkk..`] });
def('ruins_pit_edge', { w: 16, h: 16, frames: [`
  uuuuuuuDuuuuuuuD
  UUUUUUUDUUUUUUUD
  UUUUUUUDUUUUUUUD
  UUUUUUUDUUUUUUUD
  DDDDDDDDDDDDDDDD
  UUUDUUUUUUUDUUUU
  DDDkDDDDDDDkDDDD
  DDDkDDDDDDDkDDDD
  DDDkDDDDDDDkDDDD
  kkkkkkkkkkkkkkkk
  DDDDDDDkDDDDDDDk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`, `
  uuuuuuuDuuuuuuuD
  UUUUUUUDUUUUUUUD
  UUUUUUUDUUUUUUUD
  UUUUUUUDUUUUUUUD
  DDDDDDDDDDDDDDDD
  UUUDUUUUUUUDUUUU
  DDDkDDDDDDDkDDDD
  DDDkDDDDDDDkDDDD
  DDDkDDDDDDDkDDDD
  kkkkkkkkkkkkkkkk
  DDDDDDDkDDDDDDDk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`] });
def('ruins_pit_in', { w: 16, h: 16, frames: [`
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkDkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkDkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkDkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkDkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`, `
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkDkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkDkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkDkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkDkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`] });
def('ruins_spikes', { w: 16, h: 16, frames: [`
  zzzzzzzzzzzzzzzq
  zuuuuuuuuuuuuuuq
  zuzzzzzzzzzzzquq
  zuzqqqqqqqqqqquq
  zuzqqqqqqqqqqquq
  zuzkkkqqqqkkkquq
  zuzkskqqqqkskquz
  zuzqqqqqqqqqqquz
  zuzqqqqqqqqqqquq
  zuzqqqqqqqqqqquq
  zuzqqqqqqqqqqquq
  zuzkkkqqqqkkkquq
  zuzkskqqqqkskquq
  zuzqqqqqqqqqqquq
  zuuuuuuuuuuuuuuq
  qqqqqqzzzqqqqqqq`, `
  zzzzkzzzzzzkzzzq
  zuukwkuuuukwkuuq
  zuzkwkzzzzkwkquq
  zukwlgkqqkwlgkuq
  zukwlgkqqkwlgkuq
  zukwlskqqkwlskuq
  zukkkkkqqkkkkkuz
  zuzqkqqqqqqkqquz
  zuzkwkqqqqkwkquq
  zuzkwkqqqqkwkquq
  zukwlgkqqkwlgkuq
  zukwlgkqqkwlgkuq
  zukwlskqqkwlskuq
  zukkkkkqqkkkkkuq
  zuuuuuuuuuuuuuuq
  qqqqqqzzzqqqqqqq`] });
def('ruins_deco', { w: 16, h: 16, frames: [`
  ................
  ................
  ................
  ................
  .....xq.........
  ....xqqu........
  .....quu..xq....
  ..........qu....
  ................
  ................
  ...xq...........
  ..xqqu..........
  ...uu...........
  ................
  ................
  ................`, `
  ................
  ................
  .....q..........
  ......q.........
  ......uq........
  .......u........
  .......uq.......
  ......q..q......
  .....q....u.....
  .....q....q.....
  ....q...........
  ................
  ................
  ................
  ................
  ................`, `
  ................
  ................
  ................
  ......SSSS......
  ....SSxxxSSS....
  ...SSSSSSSSSS...
  .....SSSSSS.....
  ................
  ................
  .........SSS....
  .......SSxxSSS..
  ........SSSSS...
  ................
  ................
  ................
  ................`, `
  ................
  ................
  ................
  ................
  ......mm........
  .....mmuU.......
  ......uU........
  ..........m.....
  .........mmU....
  ...mU.....U.....
  ...uU...........
  ................
  ................
  ................
  ................
  ................`] });

/* ───── المقبرة · tomb (cold blue-grey stone, gold trim) ───── */
def('tomb_floor', { w: 16, h: 16, frames: [`
  dddddddddddddddn
  dddddddddddddddn
  dddddddddddddddn
  dddddddddddddddn
  dddddddddddddddn
  dddddddddddddddn
  dddddddddddddddn
  nnnnnnnnnnnnnnnn
  dddddddndddddddd
  dddddddndddddddd
  dddddddndddddddd
  dddddddndddddddd
  dddddddndddddddd
  dddddddndddddddd
  dddddddndddddddd
  nnnnnnnnnnnnnnnn`, `
  ddddddnddddddddn
  ddddddnddddddddn
  dddddndddddddddn
  ddddnndddddddddn
  dddndddddddddddn
  dddndddddddddddn
  ddnddddddddddddn
  nnnnnnnnnnnnnnnn
  dddddddndddddddd
  dddddddndddddddd
  dddddddndddddddd
  dddddddnddddssdd
  dddddddndddddddd
  dddddddndddddddd
  dddddddndddddddd
  nnnnnnnnnnnnnnnn`, `
  dddddddddddddddn
  dddddddddddddddn
  dddddddddddddddn
  dddddddddddddddn
  dddddddddddddddn
  dddddddddddddddn
  dddddddddddddddn
  nnnnnnnnnnnnnnnn
  dddddddndddddddd
  dddddddndddddddd
  dddddddndndndndd
  dddddddnddndndnd
  dddddddndndndndd
  dddddddndddddddd
  dddddddndddddddd
  nnnnnnnnnnnnnnnn`, `
  dddddddddddddddn
  dddddddddddddddn
  dddssddddddddddn
  ddssssdddddddddn
  dddsssdddddddddn
  dddddddddddddnnn
  ddddddddddddddnn
  nnnnnnnnnnnnnnnn
  dddddddndddddddd
  dddddddndddddddd
  dddddddndddddddd
  dddddddndddddddd
  dddndddndddddddd
  ddnndddndddddddd
  dnnddddndddddddd
  nnnnnnnnnnnnnnnn`] });
def('tomb_wall_top', { w: 16, h: 16, frames: [`
  gggggggggggggggn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  gssssssssssssssn
  nnnnnnnnnnnnnnnn`, `
  gggggggggggggggn
  gssssssssssssssn
  gssssssssssssssn
  gssddddddddddssn
  gssdggggggggggsn
  gssdgssssssssssn
  gssdgssssssssssn
  gssdgssssssssssn
  gssdgssssssssssn
  gssdgssssssssssn
  gssdgssssssssssn
  gssdgssssssssssn
  gssdgssssssssssn
  gsssgssssssssssn
  gssssssssssssssn
  nnnnnnnnnnnnnnnn`] });
def('tomb_wall_face', { w: 16, h: 16, frames: [`
  sssssssssssssssn
  sssssssssssssssn
  sssssssssssssssn
  aaaaaaaaaaaaaaaa
  OOOOOOOOOOOOOOOO
  ssdddddkssdddddk
  dddddddkdddddddk
  dddddddkdddddddk
  dddddddkdddddddk
  kkkkkkkkkkkkkkkk
  dddkssdddddkssdd
  dddkdddddddkdddd
  dddkdddddddkdddd
  nnnknnnnnnnknnnn
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`, `
  sssssssssssssssn
  sssssssssssssssn
  sssssssssssssssn
  aaaaaaaaaaaaaaaa
  OOOOOOOOOOOOOOOO
  ssdddddkssdddddk
  dddddddkdddayddk
  dddddddkdddOaddk
  dddddddkdddddddk
  kkkkkkkkkkkkkkkk
  dddkssdddddkssdd
  dddkdddddddkdddd
  dddkdddddddkdddd
  nnnknnnnnnnknnnn
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`] });
def('tomb_pillar', { w: 16, h: 24, frames: [`
  ................
  ................
  ..kkkkkkkkkkkk..
  .kllllllllllggk.
  .klggggggggggsk.
  .klggggggggggsk.
  .kggggggggggssk.
  .kkkkkkkkkkkkkk.
  .kyaaaaaaaaaaOk.
  .kkkkkkkkkkkkkk.
  ..kgsssssssddk..
  ..kgsssssssddk..
  ..kgssnnnssddk..
  ..kgssnsnssddk..
  ..kgssnnnssddk..
  ..kgsssnsssddk..
  ..kgsssnsssddk..
  ..kgsssssssddk..
  ..kgsssssssddk..
  .kkkkkkkkkkkkkk.
  .kyaaaaaaaaaaOk.
  .kgssssssssdddk.
  .kkkkkkkkkkkkkk.
  ..kkkkkkkkkkkk..`] });
def('tomb_pit_edge', { w: 16, h: 16, frames: [`
  ssdddddkssdddddk
  dddddddkdddddddk
  dddddddkdddddddk
  dddddddkdddddddk
  kkkkkkkkkkkkkkkk
  dddknnnnnnnkdddn
  nnnknnnnnnnknnnn
  nnnknnnnnnnknnnn
  nnnknnnnnnnknnnn
  kkkkkkkkkkkkkkkk
  nnnnnnnknnnnnnnk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`, `
  ssdddddkssdddddk
  dddddddkdddddddk
  dddddddkdddddddk
  dddddddkdddddddk
  kkkkkkkkkkkkkkkk
  dddknnnnnnnkdddn
  nnnknnnnnnnknnnn
  nnnknnnnnnnknnnn
  nnnknnnnnnnknnnn
  kkkkkkkkkkkkkkkk
  nnnnnnnknnnnnnnk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`] });
def('tomb_pit_in', { w: 16, h: 16, frames: [`
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkknkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkknkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kknkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkknkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`, `
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkknkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkknkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kknkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkknkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`] });
def('tomb_spikes', { w: 16, h: 16, frames: [`
  dddddddddddddddn
  dkkkkkkkkkkkkkkn
  dkdddddddddddnkn
  dkdnnnnnnnnnnnkn
  dkdnnnnnnnnnnnkn
  dkdkkknnnnkkknkn
  dkdksknnnnksknkn
  nkdnnnnnnnnnnnkn
  dkdnnnnnnnnnnnkd
  dkdnnnnnnnnnnnkd
  dkdnnnnnnnnnnnkd
  dkdkkknnnnkkknkd
  dkdksknnnnksknkd
  dkdnnnnnnnnnnnkd
  dkkkkkkkkkkkkkkd
  nnnnnnnnnnnnnnnn`, `
  ddddkddddddkdddn
  dkkkwkkkkkkwkkkn
  dkdkwkddddkwknkn
  dkkwlgknnkwlgkkn
  dkkwlgknnkwlgkkn
  dkkwlsknnkwlskkn
  dkkkkkknnkkkkkkn
  nkdnknnnnnnknnkn
  dkdkwknnnnkwknkd
  dkdkwknnnnkwknkd
  dkkwlgknnkwlgkkd
  dkkwlgknnkwlgkkd
  dkkwlsknnkwlskkd
  dkkkkkknnkkkkkkd
  dkkkkkkkkkkkkkkd
  nnnnnnnnnnnnnnnn`] });
def('tomb_deco', { w: 16, h: 16, frames: [`
  ................
  ................
  ................
  ......n.........
  .....nk.........
  .....k..........
  ....nk..n.......
  ....k.nk........
  ...nkkn.........
  ...n............
  ..n.............
  ................
  ................
  ................
  ................
  ................`, `
  ................
  ................
  ................
  ................
  ...g.....s......
  ...sggggggn.....
  ...s.....sn.....
  ................
  ................
  ........g..s....
  ........sgggn...
  .........n.sn...
  ................
  ................
  ................
  ................`, `
  ................
  ................
  ................
  ................
  ....gs..........
  ...gssn.........
  ....nn...gs.....
  .........sn.....
  ................
  ......gs........
  .....gssn.......
  .....snnn.......
  ................
  ................
  ................
  ................`, `
  ................
  ................
  ................
  ................
  .....nnnnnn.....
  ...nn..nn..nn...
  ..n...nnnn...n..
  ...nn..nn..nn...
  .....nnnnnn.....
  .......n........
  .......n..n.....
  .......nnn......
  ................
  ................
  ................
  ................`] });

/* ───── مغارة النار · lava (dark rock, glowing lava instead of pits) ───── */
def('lava_floor', { w: 16, h: 16, frames: [`
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDUUDDD
  DDDkDDDDDDDDDDDD
  DDDDkkDDDDDDDDDD
  DDDDDDkDDDDDDDDD
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDDDDDD
  DUUDDDDDDDDDDDDD
  DDDDDDDDDDkDDDDD
  DDDDDDDDDDDkkDDD
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDDDDDD
  DDDDDUUDDDDDDDDD
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDDDDDD`, `
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDUUDDD
  DDDkDDDDDDDDDDDD
  DDDDkkDDDDDDDDDD
  DDDDDDkkDDDDDDDD
  DDDDDDDkkDDDDDDD
  DDDDDDDDkRDDDDDD
  DUUDDDDDkOkDDDDD
  DDDDDDDDDRkDDDDD
  DDDDDDDDDDDkDDDD
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDDDDDD
  DDDDDUUDDDDDDDDD
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDDDDDD`, `
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDUUDDD
  DDDkDDDDDDDDDDDD
  DDDDkkDDDDDDDDDD
  DDDDDDkDDDDDDDDD
  DDDDDDDDDDDDDDDD
  DDDDDDDDDUUDDDDD
  DUUDDDDDUuUkDDDD
  DDDDDDDDDkkDDDDD
  DDDDDDDDDDDkkDDD
  DDDUUDDDDDDDDDDD
  DDUuUkDDDDDDDDDD
  DDUUUkUDDDDDDDDD
  DDDkkDDDDDDDDDDD
  DDDDDDDDDDDDDDDD`, `
  DDDDDDDDDDDDDDDD
  DDDDDDDkDDDDDDDD
  DDDDDDkDDDDUUDDD
  DDDkDDkDDDDDDDDD
  DDDDkDkkDDDDDDDD
  DDDDDDDDkkDDDDDD
  DDDDDDDDDDkDDDDD
  DDDDDDDDDDkkDDDD
  DDDDDDDDDDkDkDDD
  DDDDDDDDDkkDDkDD
  DDDDDDDDkDDDkDDD
  DDDDDDDDkDDDDDDD
  DDDDDDDDDDDDDDDD
  DDDDDUUDDDDDDDDD
  DDDDDDDDDDDDDDDD
  DDDDDDDDDDDDDDDD`] });
def('lava_wall_top', { w: 16, h: 16, frames: [`
  UUUUUUUUUUUUUUUU
  UUuuuuUUUUUUuuUU
  UuuUUUUDUUUuuUUD
  UuUUUUUDUUUuUUUD
  UUUUUUDDUUUUUUDD
  UUUDDDDUUuuuUUUU
  UUUUUUUUuuUUUUDU
  DUUUUUUUuUUUUUDU
  UUuuuUUUUUUUDDUU
  UuuUUUUDUUUUUUUU
  UuUUUUUDUUUuuuUU
  UUUUUUDDUUuuUUUD
  UUDDDDDUUUuUUUUD
  UUUUUUUUUUUUUUDD
  UUUUUuuUUUUDDDDU
  UUUUUUUUUUUUUUUU`, `
  UUUUUUUUUUUUUUUU
  UUuuuuUUUUUUuuUU
  UuuUUUUDUUUuuUUD
  UuUUUUUDUUUuUUUD
  UUUUUUDDUUUUUUDD
  UUUDDDDUUuuuUUUU
  UUUUkkUUuuUUUUDU
  DUUUUkkUuUUUUUDU
  UUuuuUkUUUUUDDUU
  UuuUUUUDUUUUUUUU
  UuUUUUUDUUUuuuUU
  UUUUUUDDUUuuUUUD
  UUDDDDDUUUuUUUUD
  UUUUUUUUUUUUUUDD
  UUUUUuuUUUUDDDDU
  UUUUUUUUUUUUUUUU`] });
def('lava_wall_face', { w: 16, h: 16, frames: [`
  UUUUUUUUUUUUUUUU
  UUuuUUUUUUUUuuUU
  UUUUUUUDUUUUUUUD
  uuuuuuuuuuuuuuuu
  kkkkkkkkkkkkkkkk
  UUDDkUDkUUDkUDDk
  UDDDkUDkUDDkUDDk
  UDDDkUDkUDDkUDDk
  UDDDkUDkkkkkUDDk
  UDDDkUDkUUDkUDDk
  kkkkkUDkUDDkUDDk
  UUDDkUDkUDDkkkkk
  UDDDkkkkUDDkUUDk
  UDDDkUDkUDDkUDDk
  UDDDkUDkUDDkUDDk
  kkkkkkkkkkkkkkkk`, `
  UUUUUUUUUUUUUUUU
  UUuuUUUUUUUUuuUU
  UUUUUUUDUUUUUUUD
  uuuuuuuuuuuuuuuu
  kkkkkkkkkkkkkkkk
  UUDDkUDkUUDkUDDk
  UDDDkUDkUDDkUDDk
  UDDDOUDkUDDkUDDk
  UDDDoUDkkkkkUDDk
  UDDDaUDkUUDkUDDk
  kkkkoUDkUDDkUDDk
  UUDDOUDkUDDkkkkk
  UDDDkkkkUDDkUUDk
  UDDDkUDkUDDkUDDk
  UDDDkUDkUDDkUDDk
  kkkkkkkkkkkkkkkk`] });
def('lava_pillar', { w: 16, h: 24, frames: [`
  ................
  ................
  .......kk.......
  ......kuUk......
  ......kuUDk.....
  .....kuUUDk.....
  .....kuUUDk.....
  ....kuuUUDDk....
  ....kuUUoDDk....
  ....kuUUaoDk....
  ...kuuUUUoDDk...
  ...kuUUUUODDk...
  ...kuUUUUDDDk...
  ..kuuUUUUUDDDk..
  ..kuUUoUUUDDDk..
  ..kuUUaoUUDDDk..
  ..kuUUUoUUUDDk..
  .kuuUUUOUUUDDDk.
  .kuUUUUUUUUDDDk.
  .kuUUUUUUoUDDDk.
  .kuUUUUUUaoDDDk.
  .kuuUUUUUUoDDDk.
  .kkUUUUUUUUDDkk.
  ..kkkkkkkkkkkk..`] });
def('lava_pit_in', { w: 16, h: 16, frames: [`
  ooooooooaaoooooo
  oooaaooooooooOOo
  ooaayaoooooooooo
  oooaaooooooaaooo
  ooooooooooaayaoo
  oOOooooooooaaooo
  ooooooaaoooooooo
  oooooayyaooooooo
  ooooooaaooooOOoo
  oaaooooooooooooo
  aayaoooooooaaooo
  oaaooooooooaaaoo
  ooooOOoooooooooo
  oooooooooaaooooo
  ooaaooooayyaoooo
  oooooooooaaooooo`, `
  oooooooaaaaooooo
  ooaaaooooooooOOo
  oaayyaoooooooooo
  ooaaaooooooaoooo
  oooooooooooayaoo
  oOOoooooooooaooo
  oooooaaaaooooooo
  ooooaayyaaoooooo
  oooooaaaaoooOOoo
  ooaooooooooooooo
  oayaooooooaaaaoo
  ooaooooooaayyaao
  ooooOOooooaaaaoo
  ooooooooooaooooo
  oaaaaooooayaoooo
  ooaaooooooaooooo`] });
def('lava_pit_edge', { w: 16, h: 16, frames: [`
  kkkkkkkkkkkkkkkk
  DDDkDDDDDDDkDDDD
  DDDkDDDDDDDkDDDD
  UUUkUUUUUUUkUUUU
  OOOOOOOOOOOOOOOO
  yyyyaayyyyyyaayy
  ooooooaaoooooooo
  oooooayyaooooooo
  ooooooaaooooOOoo
  oaaooooooooooooo
  aayaoooooooaaooo
  oaaooooooooaaaoo
  ooooOOoooooooooo
  oooooooooaaooooo
  ooaaooooayyaoooo
  oooooooooaaooooo`, `
  kkkkkkkkkkkkkkkk
  DDDkDDDDDDDkDDDD
  DDDkDDDDDDDkDDDD
  UUUkUUUUUUUkUUUU
  OOOOOOOOOOOOOOOO
  yyaayyyyyaayyyyy
  oooooaaaaooooooo
  ooooaayyaaoooooo
  oooooaaaaoooOOoo
  ooaooooooooooooo
  oayaooooooaaaaoo
  ooaooooooaayyaao
  ooooOOooooaaaaoo
  ooooooooooaooooo
  oaaaaooooayaoooo
  ooaaooooooaooooo`] });
def('lava_spikes', { w: 16, h: 16, frames: [`
  DDDDDDDDDDDDDDDD
  DkkkkkkkkkkkkkkD
  DkuuuuuuuuuuuUkD
  DkuUUUUUUUUUUUkD
  DkuUUUUUUUUUUUkD
  DkukkkUUUUkkkUkD
  DkukskUUUUkskUkD
  DkuUUUUUUUUUUUkD
  DkuUUUUUUUUUUUkD
  DkuUUUUUUUUUUUkD
  DkuUUUUUUUUUUUkD
  DkukkkUUUUkkkUkD
  DkukskUUUUkskUkD
  DkuUUUUUUUUUUUkD
  DkkkkkkkkkkkkkkD
  DDDDDDDDDDDDDDDD`, `
  DDDDkDDDDDDkDDDD
  DkkkwkkkkkkwkkkD
  DkukwkuuuukwkUkD
  DkkwlgkUUkwlgkkD
  DkkwlgkUUkwlgkkD
  DkkwlskUUkwlskkD
  DkkkkkkUUkkkkkkD
  DkuUkUUUUUUkUUkD
  DkukwkUUUUkwkUkD
  DkukwkUUUUkwkUkD
  DkkwlgkUUkwlgkkD
  DkkwlgkUUkwlgkkD
  DkkwlskUUkwlskkD
  DkkkkkkUUkkkkkkD
  DkkkkkkkkkkkkkkD
  DDDDDDDDDDDDDDDD`] });
def('lava_deco', { w: 16, h: 16, frames: [`
  ................
  ................
  ................
  .....R..........
  ....RoR.........
  .....RaR........
  ......RoR.......
  .......RoR......
  ........RaR.....
  .........RoR....
  ..........R.....
  ................
  ................
  ................
  ................
  ................`, `
  ................
  ................
  ................
  ................
  ................
  ......uU........
  .....uUUk..uU...
  .....UUkk..Uk...
  ......kk........
  ................
  ...uUU..........
  ..uUUUk.........
  ..UUUkk.........
  ...kkk..........
  ................
  ................`, `
  ................
  ................
  ................
  ................
  .....lll........
  ....lgggs.......
  ....lkgks.......
  ....ggggs.......
  .....gsg........
  .....sss...g....
  .........ggs....
  ........gs......
  ................
  ................
  ................
  ................`, `
  ................
  ................
  ................
  ......UUU.......
  ....UUkkkUU.....
  ...UkkRRRkkU....
  ...UkRRORRkU....
  ...UkkRRRkkU....
  ....UUkkkkU.....
  ......UUUU......
  ................
  ................
  ................
  ................
  ................
  ................`] });

/* ───── كهف البلّور · crystal (teal floor, violet rock, cyan crystals) ───── */
def('crystal_floor', { w: 16, h: 16, frames: [`
  tttttttttttttttt
  ttttttttttBBtttt
  tttkkttttttttttt
  ttkttttttttttttt
  tttttttttttttttt
  ttttttttttttkttt
  tBtttttttttttktt
  tttttttttttttttt
  ttttttBBtttttttt
  tttttttttttttttt
  tttttttttttttBtt
  tttkkttttttttttt
  tttttttttttttttt
  tttttttttkkttttt
  ttBBtttttttttttt
  tttttttttttttttt`, `
  tttttttttttttttt
  ttttttttttBBtttt
  tttkkttttttttttt
  ttkttttttttttttt
  tttttttttttttttt
  ttttttttttttkttt
  tBttttkttttttktt
  tttttkbktttttttt
  tttttkcbkttttttt
  ttttttkbkttttttt
  tttttttktttttBtt
  tttkkttttttttttt
  tttttttttttttttt
  tttttttttkkttttt
  ttBBtttttttttttt
  tttttttttttttttt`, `
  tttttttttttttttt
  ttttttttttBBtttt
  tttkkttttttttttt
  ttktttttttPPtttt
  ttttttttPPtttttt
  tttttttPttttkttt
  tBttttPPtttttktt
  ttttPPtttttttttt
  tttPtttttttttttt
  ttPPtttttttttttt
  tttttttttttttBtt
  tttkkttttttttttt
  tttttttttttttttt
  tttttttttkkttttt
  ttBBtttttttttttt
  tttttttttttttttt`, `
  tttttttttttttttt
  ttttttttttBBtttt
  tttkkttttttttttt
  ttktttttkttttttt
  ttttttttkttttttt
  tttttttkktttkttt
  tBttttkttktttktt
  tttttkttttkktttt
  tttttkBtttttkttt
  ttttkttttttttttt
  tttttttttttttBtt
  tttkkttttttttttt
  tttttttttttttttt
  tttttttttkkttttt
  ttBBtttttttttttt
  tttttttttttttttt`] });
def('crystal_wall_top', { w: 16, h: 16, frames: [`
  PPPPPPPPPPPPPPPP
  PPPPpPPPPPPPPPPP
  PPPpPnPPPPPPpPPP
  PPpPPPnPPPPpPnPP
  PpPPPPPnPPpPPPnP
  PPPPPPPPPPPPPPPn
  PPPPPPPPpPPPPPPP
  nPPPPPPpPnPPPPPP
  PPPPPPpPPPnPPPPP
  PPpPPPPPPPPnPPPP
  PpPnPPPPPPPPPPpP
  pPPPnPPPPPPPPpPn
  PPPPPnPPPPPPpPPP
  PPPPPPPPpPPPPPPP
  PPPPPPPpPnPPPPPP
  PPPPPPPPPPPPPPPP`, `
  PPPPPPPPPPPPPPPP
  PPPPpPPPPPPPPPPP
  PPPpPnPPPPPPpPPP
  PPpPPPnPPPPpPnPP
  PpPPPPPnPPpPPPnP
  PPPkkPPPPPPPPPPn
  PPkbckPPpPPPPPPP
  nPkBbkPpPnPPPPPP
  PPPkkPpPPPnPPPPP
  PPpPPPPPPPPnPPPP
  PpPnPPPPPPPPPPpP
  pPPPnPPPPPPPPpPn
  PPPPPnPPPPPPpPPP
  PPPPPPPPpPPPPPPP
  PPPPPPPpPnPPPPPP
  PPPPPPPPPPPPPPPP`] });
def('crystal_wall_face', { w: 16, h: 16, frames: [`
  PPPPPPPPPPPPPPPP
  PPPPPPpPPPPPPPPP
  PPPPPpPnPPPPPPPP
  pppppppppppppppp
  kkkkkkkkkkkkkkkk
  PPPPnnkPPPPPPnnk
  PPnnnnkPPnnnnnnk
  Pnnnnnknnnnnnnkk
  nnnnnkkPPPnnnkPP
  kkkkkPPPnnnnkPPn
  PPPkPPnnnnnkPnnn
  PPnkPnnnnnkknnnn
  Pnnknnnnnkkknnnk
  nnnkknnkkkPPkkkP
  nnkkkkkkPPnnnkPn
  kkkkkkkkkkkkkkkk`, `
  PPPPPPPPPPPPPPPP
  PPPPPPpPPPPPPPPP
  PPPPPpPnPPPPPPPP
  pppppppppppppppp
  kkkkkkkkkkkkkkkk
  PPPPnnkPPPPPPnnk
  PPnnnnkPPnnnnnnk
  Pnnnnnknnknnnnkk
  nnnnnkkPkcknnkPP
  kkkkkPPPkcbkkPPn
  PPPkPPnkwcbkPnnn
  PPnkPnnkcbBknnnn
  Pnnknnnnkkkknnnk
  nnnkknnkkkPPkkkP
  nnkkkkkkPPnnnkPn
  kkkkkkkkkkkkkkkk`] });
def('crystal_pillar', { w: 16, h: 24, frames: [`
  ................
  .......kk.......
  ......kwck......
  .....kwccbk.....
  .....kwccbk.....
  .....kwccbk.....
  .....kwccbk.....
  .....kwccbk.kk..
  .....kwccbkkcbk.
  ..kk.kwccbkwcbk.
  .kwck.kccbkwcbk.
  .kwcbkkccbkwcbk.
  kwccbkkccbkwcbBk
  kwccbkkccbkccbBk
  kwccbBkcbbkcbbBk
  kwcbbBkcbbkcbbBk
  kwcbbBkcbbkcbbBk
  kccbbBkcbBkcbBBk
  kccbbBkbbBkcbBBk
  kcbbBBkbbBkbbBBk
  kkbbBBkbBBkbBBkk
  .knnPPnnPPnnPPk.
  .knnnPPnnnPPnnk.
  ..kkkkkkkkkkkk..`] });
def('crystal_pit_edge', { w: 16, h: 16, frames: [`
  PPPPnnkPPPPPPnnk
  PPnnnnkPPnnnnnnk
  Pnnnnnknnnnnnnkk
  nnnnnkkPPPnnnkPP
  kkkkkPPnnnnnkPnn
  nnnknnnnnnnkknnn
  nnnknnnnnnkkknnk
  nnkkknnkkkknkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkBkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`, `
  PPPPnnkPPPPPPnnk
  PPnnnnkPPnnnnnnk
  Pnnnnnknnnnnnnkk
  nnnnnkkPPPnnnkPP
  kkkkkPPnnnnnkPnn
  nnnknnnnnnnkknnn
  nnnknnnnnnkkknnk
  nnkkknnkkkknkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkBkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`] });
def('crystal_pit_in', { w: 16, h: 16, frames: [`
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkBkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkknkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkknkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`, `
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkknkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkBkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkknkkkkkkkk
  kkkkkkkkkkkkkkkk
  kkkkkkkkkkkkkkkk`] });
def('crystal_spikes', { w: 16, h: 16, frames: [`
  tttttttttttttttt
  tkkkkkkkkkkkkkkt
  tkdddddddddddnkt
  tkdnnnnnnnnnnnkt
  tkdnnnnnnnnnnnkt
  tkdkkknnnnkkknkt
  tkdksknnnnksknkt
  tkdnnnnnnnnnnnkt
  tkdnnnnnnnnnnnkt
  tkdnnnnnnnnnnnkt
  tkdnnnnnnnnnnnkt
  tkdkkknnnnkkknkt
  tkdksknnnnksknkt
  tkdnnnnnnnnnnnkt
  tkkkkkkkkkkkkkkt
  tttttttttttttttt`, `
  ttttkttttttktttt
  tkkkwkkkkkkwkkkt
  tkdkwkddddkwknkt
  tkkwlgknnkwlgkkt
  tkkwlgknnkwlgkkt
  tkkwlsknnkwlskkt
  tkkkkkknnkkkkkkt
  tkdnknnnnnnknnkt
  tkdkwknnnnkwknkt
  tkdkwknnnnkwknkt
  tkkwlgknnkwlgkkt
  tkkwlgknnkwlgkkt
  tkkwlsknnkwlskkt
  tkkkkkknnkkkkkkt
  tkkkkkkkkkkkkkkt
  tttttttttttttttt`] });
def('crystal_deco', { w: 16, h: 16, frames: [`
  ................
  ................
  ................
  ................
  ......k.........
  .....kwk........
  .....kcbk.......
  ..k..kcbk.......
  .kck.kcBk.k.....
  .kcbkkbBkkck....
  .kbBkkbBkkbk....
  ..kkk.kk.kk.....
  ................
  ................
  ................
  ................`, `
  ................
  ................
  ................
  ................
  ................
  ....kkk.........
  ...kippk........
  ...kpPPk..kk....
  ....klk..kipk...
  ....klk..kPPk...
  .....k....kk....
  ................
  ................
  ................
  ................
  ................`, `
  ................
  ................
  ................
  ................
  ................
  .....Bn.........
  ....Bnnk........
  .....nkk...Bn...
  ...........nk...
  ................
  ...Bn...........
  ..Bnnk..........
  ...kk...........
  ................
  ................
  ................`, `
  ................
  ................
  ................
  ................
  .......k........
  .......k........
  ......kk.b......
  .....k..k.......
  ....k....kk.....
  ....k......k....
  ...k............
  ................
  ................
  ................
  ................
  ................`] });
})();
