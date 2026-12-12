'use strict';
{
// ================= constants & data =================
const TS=32,CAP=10,PI2=Math.PI*2,NEU=8,FR=4;
let MW=64,MH=64,WW=MW*TS,WH=MH*TS;
const $=s=>document.querySelector(s);
const cv=$('#cv'),ctx=cv.getContext('2d'),mini=$('#mini'),mctx=mini.getContext('2d');
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const SAVE='rimal-save-3',PREF='rimal-prefs';store.del('rimal-save-1');store.del('rimal-save-2');

const UNITS={
  worker:{n:'عامل',hp:40,spd:74,dmg:3,rng:0,cd:1.1,sight:6,r:9,pop:1,cost:{food:50},time:9,armor:0,cls:'wrk'},
  spear:{n:'رمّاح',hp:100,spd:66,dmg:8,rng:0,cd:1,sight:6,r:10,pop:1,cost:{food:40,gold:25},time:10,armor:1,cls:'inf',bonus:{cav:3,siege:1.5}},
  archer:{n:'رامي',hp:55,spd:72,dmg:7,rng:150,cd:1.3,sight:7.5,r:9,pop:1,cost:{food:30,gold:45},time:11,armor:0,cls:'rng',bonus:{inf:2,wrk:1.5,bld:.5},proj:'arrow'},
  rider:{n:'فارس',hp:130,spd:120,dmg:10,rng:0,cd:1.1,sight:7,r:13,pop:2,cost:{food:60,gold:80},time:14,armor:1,cls:'cav',bonus:{rng:2.2,siege:2.5,wrk:1.5}},
  camel:{n:'هجّان',hp:125,spd:104,dmg:9,rng:0,cd:1.1,sight:7,r:13,pop:2,cost:{food:70,gold:55},time:14,armor:1,cls:'cav',bonus:{cav:2.6,wrk:1.5,rng:1.3},hint:'راكب جمل يغلب الفرسان'},
  cata:{n:'منجنيق',hp:120,spd:42,dmg:30,rng:270,cd:3.6,sight:8.6,r:15,pop:3,cost:{food:100,gold:150},time:20,armor:0,cls:'siege',bonus:{bld:3.5},proj:'stone',splash:36},
  hero:{n:'البطل المحارب',hp:480,spd:84,dmg:18,rng:0,cd:1,sight:8.5,r:12,pop:2,cost:{food:220,gold:220},time:32,armor:3,cls:'hero',bonus:{bld:1.5},req:'barracks',hint:'قوي بالسيف، وعنده «صيحة الحرب» تقوّي اللي حوله'},
  carv:{n:'قافلة تجارية',hp:170,spd:44,dmg:0,rng:0,cd:9,sight:4,r:13,pop:0,cost:{},time:1,armor:1,cls:'carv'},
  heroA:{n:'بطل الرماية',hp:360,spd:82,dmg:13,rng:175,cd:1.1,sight:9.5,r:12,pop:2,cost:{food:200,gold:240},time:32,armor:2,cls:'hero',bonus:{inf:1.4},proj:'arrow',req:'barracks',hint:'يرمي من بعيد، وعنده «مطر السهام» تنزل على كل الأعداء بمكان واحد'},
  heroM:{n:'البطل التاجر',hp:400,spd:84,dmg:11,rng:0,cd:1,sight:8.5,r:12,pop:2,cost:{food:240,gold:180},time:32,armor:2,cls:'hero',req:'barracks',hint:'عنده «كنز التاجر»: يجيب ذهب وتمر، ويخلّي العمّال حوله يجمعون أسرع'},
  camelA:{n:'رامي الهجن',hp:100,spd:104,dmg:7,rng:145,cd:1.35,sight:8,r:13,pop:2,cost:{food:75,gold:70},time:15,armor:1,cls:'cav',bonus:{inf:1.6,wrk:1.5},proj:'arrow',tribe:'badia',hint:'يرمي وهو راكب جمل، سريع ويغلب الرمّاحين من بعيد'},
  javelin:{n:'رامي الحراب',hp:80,spd:70,dmg:10,rng:115,cd:1.6,sight:7,r:10,pop:1,cost:{food:45,gold:40},time:11,armor:0,cls:'rng',bonus:{cav:2.2,siege:1.5,ship:1.5},proj:'jav',tribe:'sahil',hint:'حرابه تغلب الفرسان والهجّانة والسفن'},
  slinger:{n:'المقلاع',hp:60,spd:72,dmg:6,rng:165,cd:1.3,sight:7.5,r:9,pop:1,cost:{food:35,gold:30},time:10,armor:0,cls:'rng',bonus:{rng:2,bld:1.3},proj:'sling',tribe:'jabal',hint:'رخيص، ويغلب الرماة من بعيد'},
  shield:{n:'حامل الدرع',hp:160,spd:58,dmg:6,rng:0,cd:1,sight:6,r:11,pop:1,cost:{food:55,gold:30},time:12,armor:4,cls:'inf',bonus:{cav:1.4},tribe:'waha',hint:'درعه يصد السهام، خلّه يمشي قدّام الجيش'},
  warship:{n:'سفينة حربية',hp:260,spd:80,dmg:9,rng:190,cd:1.5,sight:8.5,r:17,pop:3,cost:{food:90,gold:120},time:22,armor:2,cls:'ship',naval:1,bonus:{ship:1.6,bld:1.3},proj:'arrow',hint:'ترمي سهام على السفن واللي على الساحل'},
  transport:{n:'سفينة نقل',hp:240,spd:92,dmg:0,rng:0,cd:9,sight:7,r:17,pop:2,cost:{food:80,gold:50},time:16,armor:2,cls:'ship',naval:1,cap:8,hint:'تشيل ٨ من جيشك وتنقلهم من ساحل لساحل'},
  gazelle:{n:'غزال',hp:30,spd:96,dmg:0,rng:0,cd:9,sight:5,r:9,pop:0,cost:{},time:1,armor:0,cls:'ani'},
  wolf:{n:'ذيب',hp:75,spd:92,dmg:6,rng:0,cd:1,sight:6,r:10,pop:0,cost:{},time:1,armor:0,cls:'ani',bonus:{wrk:1.5}},
  healer:{n:'المداوي',hp:70,spd:70,dmg:0,rng:0,cd:1,sight:7,r:9,pop:1,cost:{food:60,gold:45},time:13,armor:0,cls:'inf',heal:6,hrng:110,hint:'يعالج جيشك المجروح اللي حوله، وما يقاتل. خلّه يمشي ورا الجيش'},
  scout:{n:'الكشّاف',hp:65,spd:138,dmg:3,rng:0,cd:1.2,sight:11,r:12,pop:1,cost:{food:45,gold:15},time:8,armor:0,cls:'cav',bonus:{wrk:1.2},hint:'سريع ويشوف بعيد. اضغط «استكشف» ويلف الخريطة لحاله'},
  trader:{n:'جمل التجارة',hp:110,spd:60,dmg:0,rng:0,cd:9,sight:5,r:13,pop:1,cost:{food:70,gold:40},time:14,armor:1,cls:'wrk',hint:'يمشي بين سوقك وسوق بعيد ويجيب ذهب. كل ما بعد السوق زاد الذهب'}
};
UNITS.worker.bonus={ani:4};
const UT=Object.keys(UNITS);
const MELEE={spear:1,rider:1,camel:1,hero:1,heroM:1,shield:1};
const isHero=t=>t==='hero'||t==='heroA'||t==='heroM';
const ABIL={hero:{n:'صيحة الحرب',cd:45,tip:'صيحة الحرب تقوّي هجوم وسرعة جيشك القريب من البطل ١٢ ثانية.'},heroA:{n:'مطر السهام',cd:40,tip:'مطر السهام تنزل على كل الأعداء حول الهدف، حتى لو كانوا كثير.'},heroM:{n:'كنز التاجر',cd:60,tip:'كنز التاجر يعطيك ٢٠٠ ذهب و١٠٠ تمر، والعمّال حوله يجمعون أسرع ٢٠ ثانية.'}};
const BLDS={
  keep:{n:'القلعة',w:3,h:3,hp:1800,cost:{food:350,gold:300},time:60,pop:10,drop:1,trains:['worker','scout','hero','heroA','heroM'],atk:{dmg:7,rng:210,cd:1.5},sight:9,armor:3,hint:'تدرّب العمّال والأبطال، وتستقبل التمر والذهب، وترمي سهام على العدو القريب'},
  house:{n:'بيت شعر',w:2,h:2,hp:350,cost:{food:50},time:14,pop:6,sight:4,armor:1,hint:'يزيد السكان ٦'},
  store:{n:'مخزن',w:2,h:2,hp:450,cost:{food:60},time:16,drop:1,sight:5,armor:1,hint:'العمّال يرجعون له بالتمر والذهب، ابنه جنب النخل أو المناجم البعيدة'},
  barracks:{n:'ثكنة',w:3,h:3,hp:1000,cost:{food:120,gold:40},time:26,trains:['spear','archer','healer'],sight:6,armor:2},
  tower:{n:'برج',w:2,h:2,hp:700,cost:{food:60,gold:120},time:28,atk:{dmg:9,rng:230,cd:1.2},sight:8,armor:3,req:'barracks',hint:'يرمي سهام على أي عدو يقرّب'},
  smithy:{n:'حدّاد',w:2,h:2,hp:700,cost:{food:100,gold:80},time:24,sight:5,armor:2,req:'barracks',research:1,hint:'ترقّي هجوم جيشك ودروعه، وتخلّي العمّال يجمعون أسرع'},
  port:{n:'ميناء',w:2,h:2,hp:600,cost:{food:120,gold:60},time:24,sight:7,armor:2,water:1,inc:8,max:3,trains:['warship','transport'],hint:'لازم يلاصق الماء، ويجيب لك ٨ ذهب كل ١٠ ثواني من التجارة. وإذا كان على البحر تدرّب منه سفن'},
  stable:{n:'إسطبل',w:3,h:3,hp:1000,cost:{food:120,gold:120},time:30,trains:['rider','camel'],sight:6,armor:2,req:'barracks'},
  workshop:{n:'ورشة',w:3,h:3,hp:900,cost:{food:150,gold:200},time:36,trains:['cata'],sight:6,armor:2,req:'stable'},
  wonder:{n:'العجيبة',w:4,h:4,hp:3000,cost:{food:1000,gold:1000},time:120,sight:8,armor:4,req:'smithy',max:1,hint:'صرح ضخم وغالي. إذا خلص بناه وصمد ١٠ دقايق تفوز المعركة'},
  market:{n:'السوق',w:3,h:3,hp:900,cost:{food:150,gold:60},time:28,sight:6,armor:2,req:'barracks',max:2,trains:['trader'],hint:'تبدّل فيه تمر بذهب أو ذهب بتمر، وتدرّب منه جمل التجارة. وتقدر تبني سوقين'},
  wall:{n:'سور',w:1,h:1,hp:320,cost:{food:6,gold:4},time:5,sight:3,armor:3,wall:1,hint:'يسكّر الطريق على العدو. المنجنيق يهدّه بسرعة'},
  gate:{n:'بوابة',w:1,h:1,hp:520,cost:{food:20,gold:25},time:10,sight:4,armor:4,wall:1,gate:1,hint:'جزء من السور، تنفتح لجيشك وحلفائك بس'},
  wtower:{n:'برج السور',w:1,h:1,hp:650,cost:{food:30,gold:70},time:18,sight:7,armor:4,wall:1,req:'tower',atk:{dmg:7,rng:200,cd:1.4},hint:'برج صغير تحطه فوق قطعة سور أو بالسور نفسه، ويرمي سهام على العدو'},
  ditch:{n:'خندق',w:1,h:1,hp:400,cost:{food:8},time:4,sight:2,armor:6,soft:1,hint:'يبطّئ العدو اللي يمشي فيه للنص، وجيشك اللي واقف فيه ياخذ ضرر أقل من السهام'}
};
const LIGHT={keep:1,tower:1,port:1,wonder:1,wtower:1};const LINE={wall:1,ditch:1};
const BT=Object.keys(BLDS);
const BUILD_LIST=['house','store','barracks','tower','smithy','market','wall','gate','wtower','ditch','port','stable','workshop','keep','wonder'];
const UPG={
  melee:{n:'حدّ السلاح',d:'+٢ هجوم للرمّاحين والفرسان والهجّانة والبطل',cost:[{food:120,gold:90},{food:200,gold:200}],time:[30,40]},
  ranged:{n:'أقواس مشدودة',d:'+٢ هجوم لكل اللي يرمون من بعيد، والأبراج والقلعة',cost:[{food:100,gold:110},{food:180,gold:220}],time:[30,40]},
  armor:{n:'دروع',d:'+١ درع لكل الجيش',cost:[{food:140,gold:100},{food:220,gold:220}],time:[34,44]},
  gather:{n:'أدوات العمّال',d:'العمّال يجمعون أسرع ٢٠٪',cost:[{food:110,gold:60},{food:180,gold:140}],time:[26,36]}
};
const UK=Object.keys(UPG);
const RN={food:'تمر',gold:'ذهب',meat:'لحم'};
const RK=t=>t==='gold'?'gold':'food';
const TEAM=[{m:'#2f6fe0',l:'#a9c8ff',d:'#183f8f',n:'الأزرق'},{m:'#d2382c',l:'#ffab9c',d:'#7e1a13',n:'الأحمر'},{m:'#2f9a52',l:'#a5e8b6',d:'#17602f',n:'الأخضر'},{m:'#8d4fd1',l:'#d6b8ff',d:'#4f2585',n:'البنفسجي'}];
TEAM[NEU]={m:'#e0b13a',l:'#fff0b0',d:'#8a6a18',n:'القافلة'};
const COLS=[{m:'#2f6fe0',l:'#a9c8ff',d:'#183f8f',n:'الأزرق',ch:'#5a93ee',mi:'#6aa6ff'},{m:'#d2382c',l:'#ffab9c',d:'#7e1a13',n:'الأحمر',ch:'#d63c2c',mi:'#ff4d3d'},{m:'#2f9a52',l:'#a5e8b6',d:'#17602f',n:'الأخضر',ch:'#3cb868',mi:'#46d070'},
  {m:'#8d4fd1',l:'#d6b8ff',d:'#4f2585',n:'البنفسجي',ch:'#ad5fe6',mi:'#b77bff'},{m:'#d9821f',l:'#ffd29e',d:'#7f4608',n:'البرتقالي',ch:'#c98a2a',mi:'#ffa040'},{m:'#d14a8c',l:'#ffb8da',d:'#7a1f4e',n:'الوردي',ch:'#e86aa0',mi:'#ff6fb0'}];
const EMBS=['بدون','نخلة','سيفين','هلال','صقر','جمل','نجمة'],TEMB={badia:5,sahil:3,jabal:4,waha:1};
const HLV=[0,120,300,550,900,1350,1900,2600,3400,4300];
const hlvOf=x=>{let l=1;for(let i=0;i<HLV.length;i++)if((x||0)>=HLV[i])l=i+1;return l};
const HPERK=[[3,'«قدرة البطل» ترجع أسرع ١٥٪'],[5,'يعالج الجيش اللي حوله شوي شوي'],[7,'تدرّبه أرخص ٢٠٪ وأسرع ٣٠٪'],[10,'درعه أقوى (+٢)']];
function pickCols(want){const c=[-1,-1,-1,-1],used=new Set();for(let t=0;t<4;t++){const w=want&&want[t];if(Number.isInteger(w)&&w>=0&&w<COLS.length&&!used.has(w)){c[t]=w;used.add(w)}}
  for(let t=0;t<4;t++)if(c[t]<0){let k=used.has(t)?-1:t;if(k<0)k=COLS.findIndex((_,j)=>!used.has(j));c[t]=k;used.add(k)}return c}
function applyCols(col,emb){for(let t=0;t<4;t++){const k=col&&COLS[col[t]]?col[t]:t;TEAM[t]=Object.assign({},COLS[k],{e:emb&&emb[t]||0});CH_C[t]=COLS[k].ch;MINI_C[t]=COLS[k].mi}}
const hlv=tm=>S&&S.hl&&tm>=0&&tm<4?S.hl[tm]||1:1,heroK=tm=>1+.04*(hlv(tm)-1);
function heroBoost(u){if(u&&isHero(u.type)){u.mhp=u.hp=Math.round(UNITS[u.type].hp*heroK(u.team));if(u.team<NEU)S.stats[u.team].hh=1}return u}
const GZ=9,WF=10;TEAM[GZ]={m:'#c08a4a',l:'#ecd2a6',d:'#6b4a26',n:'الغزلان'};TEAM[WF]={m:'#5d5d66',l:'#a6a6b0',d:'#2e2e33',n:'الذياب'};
const DIFF={
  easy:{n:'سهل',mul:.75,first:420,every:160,wave:4,grow:2,workers:12,towers:1,up:1},
  normal:{n:'متوسط',mul:1,first:300,every:130,wave:6,grow:3,workers:16,towers:2,up:2},
  hard:{n:'صعب',mul:1.3,first:200,every:100,wave:8,grow:4,workers:20,towers:3,up:2,navy:3},
  expert:{n:'خبير',mul:1.45,first:180,every:90,wave:9,grow:4,workers:24,towers:3,up:2,navy:4,smart:1}
};
DIFF.normal.navy=2;DIFF.easy.navy=0;
const TRIBES={
  badia:{n:'البادية',d:'الهجّانة أرخص ٢٠٪ وأسرع، وعندهم «رامي الهجن»',u:'camelA',b:'stable'},
  sahil:{n:'الساحل',d:'الميناء والسفن أرخص، والميناء يجيب ذهب أكثر، وعندهم «رامي الحراب»',u:'javelin',b:'barracks'},
  jabal:{n:'الجبل',d:'مبانيهم أقوى ٢٥٪ وأبراجهم تضرب أقوى، وعندهم «المقلاع»',u:'slinger',b:'barracks'},
  waha:{n:'الواحة',d:'يجمعون التمر أسرع ١٥٪ وبيوتهم تزيد السكان ٨، وعندهم «حامل الدرع»',u:'shield',b:'barracks'}
};
const TK=Object.keys(TRIBES);
const MODES={
  duel:{n:'واحد ضد واحد',teams:[0,1],ally:{0:0,1:1}},
  two:{n:'أنت ضد اثنين',teams:[0,2,3],ally:{0:0,2:1,3:1}},
  team:{n:'٢ ضد ٢',teams:[0,1,2,3],ally:{0:0,3:0,1:1,2:1}},
  ffa:{n:'الكل ضد الكل',teams:[0,1,2,3],ally:{0:0,1:1,2:2,3:3}}
};
MODES.tut={...MODES.duel,n:'الدرس'};MODES.online={...MODES.duel,n:'أونلاين'};MODES.coop={n:'مع صاحبك',teams:[0,1,2,3],ally:{0:0,3:0,1:1,2:1}};
MODES.surv={n:'الصمود',teams:[0,1],ally:{0:0,1:1}};MODES.ffa4={...MODES.ffa,n:'الكل ضد الكل أونلاين'};MODES.team4={...MODES.team,n:'٢ ضد ٢ أونلاين'};MODES.edit={...MODES.duel,n:'المحرر'};
const MAPS={s:{n:'صغيرة',w:52},m:{n:'متوسطة',w:64},l:{n:'كبيرة',w:88}};
const THEMES={desert:{n:'صحراء',oas:1,nO:1,oR:1,nR:1,len:12,grass:.3,gold:1,sea:0,wadi:1,ground:'#e2c387'},oasis:{n:'واحات',oas:1.5,nO:2.2,oR:1.25,nR:.35,len:10,grass:.5,gold:1,sea:0,wadi:1,ground:'#dfc485'},
  mountain:{n:'جبال',oas:.85,nO:.6,oR:1,nR:2.2,len:18,grass:.22,gold:2,sea:0,wadi:1,ground:'#d6ae78'},coast:{n:'ساحل',oas:.8,nO:.5,oR:1,nR:.6,len:12,grass:.4,gold:1,sea:1,ground:'#e8cf98'}};
const CAMP=[
  {n:'الخيمة الأولى',story:'بعد سنين جفاف، رحلت قبيلتك لواحة جديدة. قبل لا يوصل خبرك للقبائل الثانية، لازم تعمّر وتجهّز.',goal:'اجمع ٦٠٠ تمر و٤٠٠ ذهب، وابنِ ثكنة.',end:'عمّرت الواحة، وصار عندك ثكنة تحميها. بس الخبر وصل لقبيلة الذئاب…',mode:'duel',map:'s',theme:'oasis',diff:'easy',passive:1,obj:{k:'collect',food:600,gold:400,bld:'barracks'}},
  {n:'ليلة الغارة',story:'قبيلة الذئاب سمعت عن واحتك، وبتهجم عليك موجة ورا موجة من بين الجبال. ابنِ أبراج وجهّز رماة.',goal:'اصمد ٨ دقايق وقلعتك واقفة.',end:'صدّيت الغارات كلها، والذئاب رجعوا لجبالهم يلمّون جروحهم.',mode:'duel',map:'s',theme:'mountain',diff:'normal',obj:{k:'survive',t:480},ai:{first:100,every:65,wave:5,grow:2}},
  {n:'قافلة اللبان',story:'تاجر من الساحل عطاك قافلة لبان توصلها للميناء اللي بالشمال. قبيلة الذئاب عرفت بالخبر، وبيحاولون ينهبونها بالطريق.',goal:'بعد ٣ دقايق تطلع القافلة من الساحل اللي تحت يمين. احمها لين يوصل جمل واحد على الأقل للعلم الذهبي فوق يسار.',end:'وصل اللبان للميناء، والتاجر صار حليفك. والحين جا وقت الحساب مع زعيم الذئاب.',mode:'duel',map:'m',theme:'coast',diff:'normal',obj:{k:'escort',delay:180},ai:{first:150,every:80}},
  {n:'سيف الصحراء',story:'زعيم الذئاب تحصّن بقلعته. بطلك بيقود الهجوم، وإذا طاح انكسرت همّة الجيش.',goal:'اهدم قلعة العدو، وبطلك لازم يبقى حي.',end:'طاحت قلعة الذئاب، وصار اسم بطلك على كل لسان.',mode:'duel',map:'m',theme:'desert',diff:'normal',obj:{k:'hero'},start:{hero:1,army:['spear','spear','spear','archer','archer'],food:600,gold:500,foe:['spear','spear','spear','archer','archer','archer']}},
  {n:'حلف القبائل',story:'قبيلتين خافوا من قوتك وتحالفوا ضدك عشان ياخذون الواحة. هذي المعركة الأخيرة.',goal:'اهدم مباني القبيلتين كلها.',end:'هزمت الحلف، وصارت الواحات كلها تحت رايتك. انتهت الحكاية… لين تبدأ وحدة جديدة.',mode:'two',map:'m',theme:'oasis',diff:'easy',obj:{k:'destroy'},start:{food:500,gold:400,army:['spear','spear','archer','archer'],blds:['barracks','tower','house']}}
];
const CAMP2=[
  {n:'صيد على الساحل',story:'وصلت قبيلتك للساحل، والأرض هنا مليانة غزلان. قبل لا يجي الشتاء، لازم تعمّر وتبني ميناء يربطك بالتجّار.',goal:'اجمع ٩٠٠ تمر و٣٠٠ ذهب، وابنِ ميناء. اصطد الغزلان: لحمها يحسب لك تمر.',end:'صار عندك ميناء ومخزون يكفيك الشتاء. بس فيه سفن غريبة بدأت تحوم حول الخليج…',mode:'duel',map:'s',theme:'coast',diff:'easy',passive:1,tribe:'sahil',obj:{k:'collect',food:900,gold:300,bld:'port'},start:{gaz:3}},
  {n:'معركة الخليج',story:'قراصنة القبيلة الحمراء يضربون قوارب الصيد. عندك ميناء وسفينتين حربية، وهم عندهم أسطول يكبر.',goal:'اغرق ٥ سفن للعدو.',end:'صار الخليج لك، والقراصنة هربوا لقلعتهم على الساحل الثاني.',mode:'duel',map:'m',theme:'coast',diff:'normal',tribe:'sahil',obj:{k:'sink',n:5},start:{food:600,gold:600,blds:['port','tower'],ships:['warship','warship'],foePort:1},ai:{first:420,navy:6}},
  {n:'الإنزال',story:'قلعة القراصنة محصّنة من جهة البر. حمّل جيشك على سفينة النقل، ونزّلهم من ورا الأبراج.',goal:'اهدم قلعة العدو. سفينة النقل تشيل ٨ من جيشك: اضغط عليها وهم مختارين يركبون، وبعدين اضغط على البر ينزلون.',end:'طاحت قلعة القراصنة، ورجع الأمان للساحل.',mode:'duel',map:'m',theme:'coast',diff:'normal',tribe:'sahil',obj:{k:'keep'},start:{food:500,gold:500,blds:['port','barracks'],ships:['transport','warship'],army:['spear','spear','spear','javelin','javelin','archer','archer'],foeTowers:3},ai:{first:300,every:110}},
  {n:'عجيبة الساحل',story:'التجّار طلبوا منك تبني منارة عظيمة تهدي السفن. القبائل الحاسدة بيحاولون يهدمونها قبل لا تكمل.',goal:'ابنِ العجيبة، واصمد فيها ٥ دقايق بعد ما تخلص.',end:'المنارة تنوّر الساحل كله، واسم قبيلتك صار على كل سفينة.',mode:'duel',map:'m',theme:'coast',diff:'normal',tribe:'sahil',obj:{k:'wonder',wt:300},start:{food:1500,gold:1400,blds:['barracks','smithy','house','house','tower']},ai:{first:240,every:85}},
  {n:'حلف البحر',story:'آخر قبيلتين بالساحل تحالفوا ضدك. بس قبيلة الواحة جات تساعدك. هذي المعركة الأخيرة.',goal:'أنت وحليفك ضد قبيلتين. اهدموا مبانيهم كلها.',end:'انتهت الحرب، والساحل كله صار تحت رايتك وراية حليفك.',mode:'team',map:'m',theme:'coast',diff:'normal',tribe:'sahil',obj:{k:'destroy'},start:{food:500,gold:400}}
];
const CAMPS=[{n:'حكاية الرمال',m:CAMP,k:'camp',a:'camp'},{n:'حملة الساحل',m:CAMP2,k:'camp2',a:'camp2'}];
const CM=()=>CAMPS[S.camp.c||0].m[S.camp.i];
const ACH=[['first','أول نصر','افز بأي معركة'],['hard','شيخ الصحراء','افز على الصعوبة الصعبة'],['flawless','ولا طوبة','افز بدون ما ينهدم لك ولا مبنى'],['fast','غارة خاطفة','افز في أقل من ١٠ دقايق'],['two','واحد ضد اثنين','افز بوضع «أنت ضد اثنين»'],['ffa','آخر الصامدين','افز بوضع «الكل ضد الكل»'],['raider','قاطع طريق','انهب ١٠ قوافل (من كل معاركك)'],['hero','بطل الحكايات','بطلك يقتل ١٠ أعداء'],['vet','محارب قديم','وصّل جندي لثلاث نجوم'],['smith','الحدّاد الماهر','كمّل كل الترقيات'],['army','جيش جرّار','يكون عندك ٤٠ جندي بنفس الوقت'],['port','تاجر البحر','ابنِ ميناء'],['tut','تلميذ نجيب','خلّص الدرس التعليمي'],['online','غلبت صاحبك','افز أونلاين ضد صاحبك'],['coop','يد وحدة','افز مع صاحبك ضد الكمبيوتر'],['camp','راوي الصحراء','خلّص «حكاية الرمال» كلها'],['expert','أسطورة الرمال','افز على مستوى «خبير»'],['wonder','صاحب العجيبة','افز بالعجيبة: تصمد ١٠ دقايق'],['sink','قبطان','اغرق ١٠ سفن للعدو (من كل معاركك)'],['hunt','صيّاد','اصطد ١٥ غزال (من كل معاركك)'],['night','غارة الليل','اهدم مبنى للعدو بالليل'],['camp2','سيد البحر','خلّص «حملة الساحل» كلها'],['daily','تحدي اليوم','افز بتحدي يومي'],['four','أربعة بغرفة','العب معركة أونلاين فيها ٤ لاعبين'],['maker','راسم الخرايط','العب على خريطة سويتها بالمحرر'],['medic','الحكيم','مداويك يعالجون ١٠٠٠ صحة بمعركة وحدة'],['surv','صامد','اصمد ١٥ دقيقة بوضع «الصمود»'],['tasks','مجتهد','خلّص ١٠ مهام يومية'],['sheikh','شيخ القبائل','وصّل لأعلى رتبة أونلاين']];
const RANKS=[[0,'راعي غنم'],[3,'خيّال'],[8,'فارس'],[15,'قائد'],[25,'أمير'],[40,'شيخ القبائل']];
const rankOf=w=>{let i=0;for(let k=0;k<RANKS.length;k++)if(w>=RANKS[k][0])i=k;return i};
const DQ=[['hunt','اصطد ٥ غزلان',5,'hunt'],['train','درّب ٢٠ وحدة',20,'trained'],['kill','اقتل ٣٠ من جيش العدو',30,'killed'],['bk','اهدم ٤ مباني للعدو',4,'bk'],['loot','انهب قافلتين',2,'loot'],['gold','اجمع ١٥٠٠ ذهب',1500,'gold'],['food','اجمع ٢٥٠٠ تمر',2500,'food'],['win','افز بمعركة',1],['heal','عالج ٤٠٠ صحة بالمداوي',400,'heal'],['sunk','اغرق سفينتين للعدو',2,'sunk'],['trade','بدّل ٤ مرات بالسوق',4,'trade'],['surv','اصمد ٥ موجات بالصمود',5]];
const SVD={easy:{first:150,every:70,k:.8},normal:{first:120,every:60,k:1},hard:{first:100,every:55,k:1.25},expert:{first:90,every:50,k:1.45}};
const CH_C=['#5a93ee','#d63c2c','#3cb868','#a06be6'];
const AS=Object.assign({u:{},loot:0,sunk:0,hunt:0},store.get('rimal-ach')||{});
const NETM={online:1,coop:1,ffa4:1,team4:1};
const GT=()=>S&&S.mode==='coop'?3:1;
const NET4=m=>m==='ffa4'||m==='team4',SLOTS={ffa4:[1,2,3],team4:[1,3,2]};
const CID=(()=>{const r=()=>Math.random().toString(36).slice(2,10);try{let c=sessionStorage.getItem('rimal-cid');if(!c){c=r();sessionStorage.setItem('rimal-cid',c)}return c}catch(e){return r()}})();
let PEERS=new Map(),lobbyOn=false,netTimer=0;
const ROT=[0,2,1,3];
const MUD={t:'#dcae72',f:'#b47d48',d:'#93643a',c:'#f2d7a6',w:'#3d2414'};

// ================= state =================
let S=null,ME=0,HUM=[0],ROLE='solo',aiTeams=[1];
let CURA=-1,wallM,gateM,ditM,terr,blk,vis,FW,FH,fvis,fexp,fA,fB,fogImg,Gs,Par,Seen,Cl,HCAP,HN,HF,hn=0,stamp=0;
const terrC=document.createElement('canvas'),fogC=document.createElement('canvas'),miniBase=document.createElement('canvas');
const fogX=fogC.getContext('2d');
function alloc(w){MW=MH=w;WW=MW*TS;WH=MH*TS;const N=MW*MH;terr=new Uint8Array(N);blk=new Uint8Array(N);wallM=new Uint8Array(N);gateM=new Uint8Array(N);ditM=new Uint8Array(N);vis=new Uint8Array(N);
  FW=MW*FR;FH=MH*FR;fvis=new Uint8Array(FW*FH);fexp=new Uint8Array(FW*FH);fA=new Uint8Array(FW*FH);fB=new Uint16Array(FW*FH);fogC.width=FW;fogC.height=FH;fogImg=fogX.createImageData(FW,FH);
  miniBase.width=MW;miniBase.height=MH;Gs=new Float32Array(N);Par=new Int32Array(N);Seen=new Uint32Array(N);Cl=new Uint32Array(N);HCAP=N*8;HN=new Int32Array(HCAP);HF=new Float32Array(HCAP);stamp=0}
alloc(64);
const cam={x:0,y:0,z:1};
let W=0,H=0,DPR=1,sel=new Set(),placing=null,retreat=false,running=false,paused=false;
let pathBudget=0,visT=0,endT=1,saveT=20,lastAlert={},helpT={},panelSig='',isTouch=false,GRP=[[],[],[]],EVQ={},formOn=false,cmdMode=null,ED=null,wcomp=new Int32Array(0),wsize=[];
const FX=[],POP=[0,1,2,3].map(()=>({u:0,c:0}));
const prefs=Object.assign({col:0,emb:-1,hx:0,vib:true,sound:true,speed:1,diff:'normal',mode:'duel',map:'m',tut:0,theme:'desert',camp:0,camp2:0,net:'online',tribe:'rand',name:'',daily:{}},store.get(PREF)||{});
if(!MODES[prefs.mode]||prefs.mode==='tut'||NETM[prefs.mode])prefs.mode='duel';if(!THEMES[prefs.theme])prefs.theme='desert';if(!['coop','ffa4','team4'].includes(prefs.net))prefs.net='online';if(!TRIBES[prefs.tribe])prefs.tribe='rand';if(!prefs.daily||typeof prefs.daily!=='object')prefs.daily={};if(!MAPS[prefs.map])prefs.map='m';

// ================= helpers =================
const idx=(x,y)=>y*MW+x,inMap=(x,y)=>x>=0&&y>=0&&x<MW&&y<MH;
const walk=(x,y)=>{if(!inMap(x,y))return false;const i=idx(x,y),b=blk[i];return b===0||b===3||(b===2&&CURA>=0&&gateM[i]===CURA+1)};
const swim=(x,y)=>inMap(x,y)&&terr[idx(x,y)]===1;
const tl=v=>Math.floor(v/TS);
const walkPx=(x,y)=>walk(tl(x),tl(y));
const swimPx=(x,y)=>swim(tl(x),tl(y));
const PX=u=>u.nav?swimPx:walkPx;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const visAt=e=>vis[idx(clamp(tl(e.x),0,MW-1),clamp(tl(e.y),0,MH-1))]===1;
const isEnemy=(a,b)=>a>=0&&b>=0&&a!==b&&a!==GZ&&b!==GZ&&S.ally[a]!==S.ally[b]&&!(S.tr&&a<4&&b<4&&S.tr[a*4+b]>S.t);
const friendly=t=>t>=0&&S.ally[t]===S.ally[ME];
const seenE=e=>RP||ED?true:e.k==='u'?friendly(e.team)||visAt(e):e.k==='b'?friendly(e.team)||e.sn:S.explored[idx(e.tx,e.ty)];
const spdOf=u=>UNITS[u.type].spd*(u.buff>S.t?1.2:1)*((u.type==='camel'||u.type==='camelA')&&trOf(u.team)==='badia'?1.12:1)*ditK(u)*seaSpd(u);
const ditAt=u=>ditM[idx(clamp(tl(u.x),0,MW-1),clamp(tl(u.y),0,MH-1))];
const ditK=u=>{if(u.nav)return 1;const o=ditAt(u);return o&&isEnemy(o-1,u.team)?.45:1};
const inDit=u=>{if(u.nav)return false;const o=ditAt(u);return !!o&&(o-1===u.team||S.ally[o-1]===S.ally[u.team])};
const trOf=tm=>S&&S.tribe&&S.tribe[tm]||'';
function trainsOf(tm,bt){const d=BLDS[bt];if(!d.trains)return null;const T=TRIBES[trOf(tm)];return T&&T.b===bt?[...d.trains,T.u]:d.trains}
function uc(tm,t){const c=UNITS[t].cost,tr=trOf(tm);if(isHero(t)&&hlv(tm)>=7)return{food:Math.round(c.food*.8),gold:Math.round(c.gold*.8)};let k=1;if(tr==='badia'&&(t==='camel'||t==='camelA'))k=.8;else if(tr==='sahil'&&UNITS[t].naval)k=.75;if(k===1)return c;const o={};for(const r in c)o[r]=Math.round(c[r]*k);return o}
function bc(tm,t){const c=BLDS[t].cost;return t==='port'&&trOf(tm)==='sahil'?{food:Math.round(c.food*.6),gold:Math.round(c.gold*.6)}:c}
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function rectD(e,x,y){const x0=e.tx*TS,y0=e.ty*TS,x1=x0+e.w*TS,y1=y0+e.h*TS;return Math.hypot(x-clamp(x,x0,x1),y-clamp(y,y0,y1))}
function edgeD(u,e){const r=UNITS[u.type].r;return e.k==='u'?Math.hypot(e.x-u.x,e.y-u.y)-r-UNITS[e.type].r:rectD(e,u.x,u.y)-r}
function wallMark(e,on){if(e.k!=='b')return;const i=idx(e.tx,e.ty);if(BLDS[e.type].soft){ditM[i]=on&&e.done?e.team+1:0;return}if(!BLDS[e.type].wall)return;wallM[i]=on?e.team+1:0;gateM[i]=on&&BLDS[e.type].gate?S.ally[e.team]+1:0}
function rebuildWalls(){wallM.fill(0);gateM.fill(0);ditM.fill(0);for(const e of S.ents.values())wallMark(e,true)}
function markRect(e,v){if(v===2&&e.k==='b'&&BLDS[e.type].soft)v=3;for(let y=e.ty;y<e.ty+e.h;y++)for(let x=e.tx;x<e.tx+e.w;x++)if(inMap(x,y))blk[idx(x,y)]=v}
function rebuildBlk(){const fo=!!(S&&S.fl&&S.fl.on);for(let i=0;i<blk.length;i++)blk[i]=terr[i]===1||terr[i]===2||(fo&&terr[i]===4)?1:0}
function ringTiles(e,r){const o=[];for(let y=e.ty-r;y<e.ty+e.h+r;y++)for(let x=e.tx-r;x<e.tx+e.w+r;x++){if(x>e.tx-r&&x<e.tx+e.w+r-1&&y>e.ty-r&&y<e.ty+e.h+r-1)continue;o.push([x,y])}return o}
function hasAdj(e){for(const[x,y]of ringTiles(e,1))if(walk(x,y))return true;return false}
function spawnTile(e,tx,ty){let best=null,bd=1e18;for(let r=1;r<=3&&!best;r++)for(const[x,y]of ringTiles(e,r)){if(!walk(x,y))continue;const cx=(x+.5)*TS,cy=(y+.5)*TS,d=(cx-tx)**2+(cy-ty)**2;if(d<bd){bd=d;best=[cx,cy]}}return best||[e.x,e.y+e.h*TS/2+16]}
function approachPt(e,u){const t=spawnTile(e,u.x,u.y),x0=e.tx*TS,y0=e.ty*TS,cx=clamp(t[0],x0,x0+e.w*TS),cy=clamp(t[1],y0,y0+e.h*TS),dx=t[0]-cx,dy=t[1]-cy,d=Math.hypot(dx,dy)||1,k=Math.min(d,UNITS[u.type].r+4);return[cx+dx/d*k,cy+dy/d*k]}
function nearWalk(x,y,R){for(let r=0;r<=R;r++)for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++)if(Math.max(Math.abs(i-x),Math.abs(j-y))===r&&walk(i,j))return[i,j];return null}
const mkStats=()=>({trained:0,killed:0,lost:0,food:0,gold:0,bk:0,loot:0,bl:0,heal:0,trade:0});
function afford(tm,c){const r=S.res[tm];return r.food>=(c.food||0)&&r.gold>=(c.gold||0)}
function pay(tm,c,s=1){const r=S.res[tm];r.food-=(c.food||0)*s;r.gold-=(c.gold||0)*s}
function lack(c){const r=S.res[ME],m=[];if(r.food<(c.food||0))m.push('تمر');if(r.gold<(c.gold||0))m.push('ذهب');return `ما عندك ${m.join(' و')} كافي`}
function hasDone(tm,t){for(const e of S.ents.values())if(e.k==='b'&&e.team===tm&&e.type===t&&e.done)return true;return false}
const reqOk=(tm,t)=>{const r=(BLDS[t]||UNITS[t]).req;return!r||hasDone(tm,r)};
const cargoN=e=>e.cargo?e.cargo.length:(e.cg||0);
const arN=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const fmtTime=s=>{s=Math.floor(s);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
const teamName=t=>t===NEU?'القافلة':t>=GZ?TEAM[t].n:S&&S.nm&&S.nm[t]?S.nm[t]:`الفريق ${TEAM[t].n}`;
function heroOf(tm){for(const e of S.ents.values())if(e.k==='u'&&e.team===tm&&isHero(e.type))return e;return null}
function heroBusy(tm){if(heroOf(tm))return true;for(const e of S.ents.values())if(e.k==='b'&&e.team===tm&&e.q.some(isHero))return true;return false}
function upBusy(tm,k){for(const e of S.ents.values())if(e.k==='b'&&e.team===tm&&e.type==='smithy'&&e.q[0]===k)return true;return false}

// ================= entities =================
function addEnt(o){o.id=S.nextId++;S.ents.set(o.id,o);return o}
function mkUnit(type,team,x,y){const d=UNITS[type];return addEnt({k:'u',type,team,x,y,hp:d.hp,mhp:d.hp,st:'idle',path:null,pi:0,needPath:false,gx:x,gy:y,tid:0,cd:0,carry:0,ct:'',rt:'',rid:0,bid:0,bq:[],did:0,ang:Math.PI/2,an:0,rp:0,scan:Math.random()*.3,gt:0,am:false,hit:0,atk:0,stk:0,sd:1e9,nstk:0,tries:0,mv:false,work:false,buff:0,cry:0,lh:-99,nav:d.naval?1:0})}
function mkBld(type,team,tx,ty,done){const d=BLDS[type],mh=Math.round(d.hp*(trOf(team)==='jabal'?1.25:1));const e=addEnt({k:'b',type,team,tx,ty,w:d.w,h:d.h,x:(tx+d.w/2)*TS,y:(ty+d.h/2)*TS,hp:done?mh:Math.max(1,mh*.1),mhp:mh,done,prog:done?1:0,q:[],qt:0,rally:null,cd:0,scan:0,tid:0,hit:0,pw:0,sn:friendly(team)});markRect(e,2);wallMark(e,true);return e}
function mkRes(rt,tx,ty,amt){const w=rt==='gold'?2:1;const e=addEnt({k:'r',type:rt,team:-1,tx,ty,w,h:w,x:(tx+w/2)*TS,y:(ty+w/2)*TS,amt,mamt:amt,hp:1,mhp:1});if(rt!=='meat')markRect(e,2);if(S.t>0&&ROLE==='host')NRL.push([e.id,rt==='gold'?1:rt==='meat'?2:0,tx,ty,amt,amt,S.t]);return e}
let NRL=[];

// ================= map generation =================
// top-left of a w×w block after turning the map r quarter-turns around its centre
function rotP(x,y,w,r){return r===0?[x,y]:r===1?[MW-y-w,x]:r===2?[MW-x-w,MH-y-w]:[y,MW-x-w]}
const base0=()=>({x:9,y:MH-13});
function baseOf(t){const b=base0();return rotP(b.x,b.y,3,ROT[t])}
function genMap(seed,sym,theme){
  const TH=THEMES[theme]||THEMES.desert,rots=sym===4?[0,1,2,3]:[0,2],A=MW*MH/4096,per=2/rots.length;
  for(let tries=0;tries<40;tries++,seed=(seed+7919)|0){
    const R=mulberry(seed);terr.fill(0);const res=[];
    const get=(x,y)=>inMap(x,y)?terr[idx(x,y)]:2;
    const set=(x,y,v)=>{for(const r of rots){const p=rotP(x,y,1,r);if(inMap(p[0],p[1]))terr[idx(p[0],p[1])]=v}};
    const B=base0(),bcs=rots.map(r=>{const p=rotP(B.x,B.y,3,r);return[p[0]+1.5,p[1]+1.5]});
    const far=(x,y,r)=>bcs.every(c=>Math.hypot(x-c[0],y-c[1])>r);
    const ph=R()*10,lo=8,hi=MW-8;
    const oasis=(cx,cy,rad)=>{for(let y=Math.floor(cy-rad-3);y<=cy+rad+3;y++)for(let x=Math.floor(cx-rad-3);x<=cx+rad+3;x++){const d=Math.hypot(x+.5-cx,y+.5-cy),n=rad*(.82+.3*Math.sin(x*1.7+y*2.3+ph));if(d<n)set(x,y,1);else if(d<n+1.8&&get(x,y)===0)set(x,y,3)}};
    const sea=(cx,cy,rad)=>{for(let y=Math.floor(cy-rad-3);y<=cy+rad+3;y++)for(let x=Math.floor(cx-rad-3);x<=cx+rad+3;x++){const d=Math.hypot(x+.5-cx,y+.5-cy),n=rad*(.93+.05*Math.sin(Math.atan2(y-cy,x-cx)*3+ph)+.04*Math.sin(x*.7+y*1.1+ph));if(d<n&&inMap(x,y))set(x,y,1)}};
    if(TH.sea)for(const[cx,cy]of sym===4?[[MW/2,-MW*.04]]:[[MW*.04,MH*.04]])sea(cx,cy,MW*(sym===4?.16:.25));
    oasis(MW/2,MH/2,(2.4+R()*(1+A*.6))*TH.oas);
    const nO=Math.max(1,Math.round(2*A*per*TH.nO)),nR=Math.round(10*A*per*TH.nR),nG=Math.max(1,Math.round(2*A*per*TH.gold));
    for(let i=0;i<nO;i++){let x=0,y=0,k=0;do{x=lo+R()*(hi-lo);y=lo+R()*(hi-lo);k++}while(k<80&&(!far(x,y,17)||Math.hypot(x-MW/2,y-MH/2)<12));oasis(x,y,(1.7+R()*1.3)*TH.oR)}
    for(let i=0;i<nR;i++){let x=Math.floor(3+R()*(MW-6)),y=Math.floor(3+R()*(MH-6));if(!far(x,y,11))continue;const n=5+Math.floor(R()*TH.len);for(let j=0;j<n;j++){if(get(x,y)===0)set(x,y,2);x+=Math.floor(R()*3)-1;y+=Math.floor(R()*3)-1}}
    if(TH.wadi){const RW=mulberry(seed^0x77ad1),dir=sym===4?[-1,0]:[-Math.SQRT1_2,-Math.SQRT1_2],pp=[-dir[1],dir[0]],L=(sym===4?MW/2:MW*.7)-1,fA=.16+RW()*.1,am=1.4+RW()*1.6,ph2=RW()*7,fd=L*(.4+RW()*.18);
      for(let s=6;s<L;s+=.5){const o=Math.sin(s*fA+ph2)*am,px=MW/2+dir[0]*s+pp[0]*o,py=MH/2+dir[1]*s+pp[1]*o,ford=s>fd&&s<fd+4.5;
        for(let y=Math.floor(py-2);y<=py+2;y++)for(let x=Math.floor(px-2);x<=px+2;x++){if(!inMap(x,y))continue;const d=Math.hypot(x+.5-px,y+.5-py);if(ford){if(d<1.8&&get(x,y)===2)set(x,y,0)}else if(d<1.25&&get(x,y)!==1)set(x,y,4)}}}
    for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)if(!far(x+.5,y+.5,8))terr[idx(x,y)]=0;
    const occ=new Uint8Array(MW*MH);
    const free=(x,y,w)=>{for(let j=0;j<w;j++)for(let i=0;i<w;i++){if(!inMap(x+i,y+j))return false;const t=terr[idx(x+i,y+j)];if(t===1||t===2||t===4||occ[idx(x+i,y+j)])return false}return true};
    const put=(t,x,y,amt)=>{const w=t==='gold'?2:1,ps=rots.map(r=>rotP(x,y,w,r));for(const p of ps)if(!free(p[0],p[1],w))return false;
      for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++)if(Math.abs(ps[i][0]-ps[j][0])<w+1&&Math.abs(ps[i][1]-ps[j][1])<w+1)return false;
      for(const p of ps){for(let j=0;j<w;j++)for(let i=0;i<w;i++)occ[idx(p[0]+i,p[1]+j)]=1;res.push({t,x:p[0],y:p[1],amt})}return true};
    for(const r of rots){const p=rotP(B.x,B.y,3,r);for(let y=p[1]-2;y<p[1]+5;y++)for(let x=p[0]-2;x<p[0]+5;x++)if(inMap(x,y))occ[idx(x,y)]=1}
    const grove=(cx,cy,n,rad,amt)=>{let c=0;for(let k=0;k<n*5&&c<n;k++){const a=R()*PI2,d=Math.sqrt(R())*rad;const x=Math.round(cx+Math.cos(a)*d),y=Math.round(cy+Math.sin(a)*d);if(far(x+.5,y+.5,4.5)&&put('food',x,y,amt))c++}};
    put('gold',B.x+7,B.y+1,1200);
    grove(B.x,B.y-6,11,3,150);
    put('gold',B.x+13,B.y+7,1500);
    grove(B.x+9,B.y-10,8,2.6,170);
    for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)if(terr[idx(x,y)]===3&&R()<TH.grass)put('food',x,y,190);
    for(let i=0;i<nG;i++)for(let k=0;k<60;k++){const x=Math.floor(lo+R()*(hi-lo-2)),y=Math.floor(lo+R()*(hi-lo-2));if(far(x,y,16)&&put('gold',x,y,2000))break}
    rebuildBlk();for(const r of res){const w=r.t==='gold'?2:1;for(let j=0;j<w;j++)for(let i=0;i<w;i++)blk[idx(r.x+i,r.y+j)]=1}
    for(const r of rots){const p=rotP(B.x,B.y,3,r);for(let y=0;y<3;y++)for(let x=0;x<3;x++)blk[idx(p[0]+x,p[1]+y)]=1}
    const s0=[B.x+1,B.y+3];if(rots.slice(1).every(r=>{const p=rotP(s0[0],s0[1],1,r);return reach(s0[0],s0[1],p[0],p[1])}))return{seed,res};
  }
  return null;
}
function reach(sx,sy,gx,gy){if(!walk(sx,sy)||!walk(gx,gy))return false;const seen=new Uint8Array(MW*MH),q=[idx(sx,sy)];seen[q[0]]=1;
  while(q.length){const c=q.pop();if(c===idx(gx,gy))return true;const x=c%MW,y=(c/MW)|0;for(let k=0;k<4;k++){const nx=x+DX[k],ny=y+DY[k];if(walk(nx,ny)&&!seen[idx(nx,ny)]){seen[idx(nx,ny)]=1;q.push(idx(nx,ny))}}}return false}

// ================= pathfinding =================
const DX=[1,-1,0,0,1,1,-1,-1],DY=[0,0,1,-1,1,-1,1,-1];
function hswap(a,b){const n=HN[a],f=HF[a];HN[a]=HN[b];HF[a]=HF[b];HN[b]=n;HF[b]=f}
function hpush(n,f){if(hn>=HCAP)return;let i=hn++;HN[i]=n;HF[i]=f;while(i>0){const p=(i-1)>>1;if(HF[p]<=HF[i])break;hswap(i,p);i=p}}
function hpop(){const top=HN[0];hn--;if(hn>0){HN[0]=HN[hn];HF[0]=HF[hn];let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<hn&&HF[l]<HF[m])m=l;if(r<hn&&HF[r]<HF[m])m=r;if(m===i)break;hswap(i,m);i=m}}return top}
function astar(sx,sy,gx,gy,W){
  W=W||walk;stamp++;hn=0;const s=idx(sx,sy),g=idx(gx,gy),cap=MW*MH>4500?9000:5000;
  const h=(x,y)=>{const dx=Math.abs(x-gx),dy=Math.abs(y-gy);return dx+dy-.5858*Math.min(dx,dy)};
  Seen[s]=stamp;Gs[s]=0;Par[s]=-1;hpush(s,h(sx,sy));let best=s,bh=h(sx,sy),it=0;
  while(hn){const c=hpop();if(Cl[c]===stamp)continue;Cl[c]=stamp;if(c===g){best=c;break}
    const cx=c%MW,cy=(c/MW)|0,hc=h(cx,cy);if(hc<bh){bh=hc;best=c}if(++it>cap)break;
    for(let k=0;k<8;k++){const dx=DX[k],dy=DY[k],nx=cx+dx,ny=cy+dy;if(!W(nx,ny))continue;if(dx&&dy&&(!W(cx+dx,cy)||!W(cx,cy+dy)))continue;
      const n=idx(nx,ny);if(Cl[n]===stamp)continue;const ng=Gs[c]+(dx&&dy?1.4142:1);if(Seen[n]!==stamp||ng<Gs[n]){Seen[n]=stamp;Gs[n]=ng;Par[n]=c;hpush(n,ng+h(nx,ny))}}}
  const out=[];let c=best;while(c!==-1){out.push(c);if(c===s)break;c=Par[c]}return out.reverse();
}
function los(x0,y0,x1,y1,P){P=P||walkPx;const d=Math.hypot(x1-x0,y1-y0),n=Math.ceil(d/8);for(let k=1;k<=n;k++){const t=k/n,x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;if(!P(x-6,y-6)||!P(x+6,y-6)||!P(x-6,y+6)||!P(x+6,y+6))return false}return true}
function makePath(u,wx,wy){
  wx=clamp(wx,6,WW-6);wy=clamp(wy,6,WH-6);const sx=tl(u.x),sy=tl(u.y),gx=tl(wx),gy=tl(wy),P=PX(u),W=u.nav?swim:walk;
  if((sx===gx&&sy===gy)||los(u.x,u.y,wx,wy,P)){u.path=[[wx,wy]];u.pi=0;return true}
  const p=astar(sx,sy,gx,gy,W);if(p.length<2){u.path=null;return false}
  const pts=p.map(i=>[(i%MW+.5)*TS,((i/MW|0)+.5)*TS]);pts.shift();
  if(p[p.length-1]===idx(gx,gy)&&P(wx,wy))pts[pts.length-1]=[wx,wy];
  const out=[];let ax=u.x,ay=u.y,i=0;
  while(i<pts.length){let j=Math.min(pts.length-1,i+10);while(j>i&&!los(ax,ay,pts[j][0],pts[j][1],P))j--;out.push(pts[j]);ax=pts[j][0];ay=pts[j][1];i=j+1}
  u.path=out;u.pi=0;return true;
}

// ================= movement =================
function freePx(x,y,P){P=P||walkPx;return P(x-5,y-5)&&P(x+5,y-5)&&P(x-5,y+5)&&P(x+5,y+5)}
function moveBy(u,mx,my){const P=PX(u),nx=u.x+mx,ny=u.y+my,loose=!freePx(u.x,u.y,P);const ok=(x,y)=>freePx(x,y,P)||(loose&&P(x,y));
  if(ok(nx,ny)){u.x=nx;u.y=ny}else if(ok(nx,u.y))u.x=nx;else if(ok(u.x,ny))u.y=ny}
function setGoal(u,x,y){u.gx=x;u.gy=y;u.needPath=true;u.path=null;u.stk=0;u.sd=1e9;u.nstk=0}
function followPath(u,dt){
  if(u.needPath){if(pathBudget<=0)return false;pathBudget--;u.needPath=false;if(!makePath(u,u.gx,u.gy))return true}
  if(!u.path)return true;
  const wp=u.path[u.pi],dx=wp[0]-u.x,dy=wp[1]-u.y,d=Math.hypot(dx,dy),last=u.pi>=u.path.length-1,sp=spdOf(u)*dt;
  if(d<=Math.max(sp,last?2:8)){if(last){u.path=null;return true}u.pi++;return false}
  moveBy(u,dx/d*sp,dy/d*sp);u.ang=Math.atan2(dy,dx);u.mv=true;
  u.stk+=dt;if(u.stk>1){const fd=Math.hypot(u.gx-u.x,u.gy-u.y);if(fd>u.sd-6){u.nstk++;if(fd<44||u.nstk>3){u.path=null;u.nstk=0;return true}u.needPath=true}else u.nstk=0;u.sd=fd;u.stk=0}
  return false;
}
function unstick(u,dt){const cx=tl(u.x),cy=tl(u.y),W=u.nav?swim:walk;let best=null,bd=1e18;for(let r=1;r<=5&&!best;r++)for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++){if(!W(x,y))continue;const px=(x+.5)*TS,py=(y+.5)*TS,d=(px-u.x)**2+(py-u.y)**2;if(d<bd){bd=d;best=[px,py]}}
  if(best){const dx=best[0]-u.x,dy=best[1]-u.y,d=Math.hypot(dx,dy)||1,s=Math.min(d,170*dt);u.x+=dx/d*s;u.y+=dy/d*s}}
const grid=new Map();
function separate(){
  grid.clear();for(const e of S.ents.values()){if(e.k!=='u')continue;const key=(tl(e.x)>>1)+(tl(e.y)>>1)*64;let a=grid.get(key);if(!a){a=[];grid.set(key,a)}a.push(e)}
  for(const[key,a]of grid){const gx=key%64,gy=(key/64)|0;for(const u of a)for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){const b=grid.get(gx+ox+(gy+oy)*64);if(!b)continue;
    for(const v of b){if(v.id<=u.id||u.nav!==v.nav)continue;let dx=v.x-u.x,dy=v.y-u.y;const d2=dx*dx+dy*dy;let rr=(UNITS[u.type].r+UNITS[v.type].r)*.8;if(u.work&&v.work)rr*=.45;if(d2>=rr*rr)continue;
      let d=Math.sqrt(d2);if(d<.01){dx=Math.random()-.5;dy=Math.random()-.5;d=Math.hypot(dx,dy)}const p=(rr-d)*.5/d;
      const wu=u.mv&&!v.mv?.2:!u.mv&&v.mv?.8:.5;CURA=u.team<NEU?S.ally[u.team]:-1;moveBy(u,-dx*p*wu,-dy*p*wu);CURA=v.team<NEU?S.ally[v.team]:-1;moveBy(v,dx*p*(1-wu),dy*p*(1-wu))}}}
}
function groupTargets(n,wx,wy,P,sp){sp=sp||24;const out=[[wx,wy]];for(let ring=1;out.length<n&&ring<14;ring++)for(let dy=-ring;dy<=ring;dy++)for(let dx=-ring;dx<=ring;dx++){if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;const x=wx+dx*sp,y=wy+dy*sp;if(freePx(x,y,P))out.push([x,y])}
  while(out.length<n)out.push([wx,wy]);return out}

// ================= orders =================
function idle(u){u.st='idle';u.path=null;u.needPath=false;u.tid=0;u.am=false}
function setMove(u,x,y,am){u.st=am?'amove':'move';u.am=!!am;u.tid=0;u.tries=0;u.bq=[];setGoal(u,x,y)}
function setAttack(u,t){if(UNITS[u.type].heal){if(u.st!=='heal'&&t)setMove(u,t.x,t.y,true);return}u.st='atk';u.tid=t.id;u.rp=0;u.path=null;u.needPath=false;u.tries=0;u.bq=[]}
function setGather(u,r){u.st='gather';u.rid=r.id;u.rt=r.type;u.path=null;u.needPath=false;u.tries=0;u.gt=0;u.bq=[]}
function setBuild(u,b,keepQ){u.st='build';u.bid=b.id;u.path=null;u.needPath=false;u.tries=0;if(!keepQ)u.bq=[]}
function nextBuild(u){while(u.bq&&u.bq.length){const b=S.ents.get(u.bq.shift());if(b&&b.k==='b'&&b.team===u.team&&(!b.done||b.hp<b.mhp)){setBuild(u,b,true);return true}}return false}
function toRet(u){u.st='ret';u.did=0;u.path=null;u.needPath=false;u.tries=0}
function moveGroup(units,wx,wy,am,line){const land=units.filter(u=>!u.nav),sea=units.filter(u=>u.nav),AM=u=>am&&u.type!=='worker'&&u.type!=='carv'&&u.type!=='transport'&&u.type!=='trader';
  if(land.length){const lt=line&&land.length>1?lineTargets(land,wx,wy):null;if(lt)land.forEach(u=>setMove(u,lt.get(u.id)[0],lt.get(u.id)[1],AM(u)));else{const ts=groupTargets(land.length,wx,wy);[...land].sort((a,b)=>((a.x-wx)**2+(a.y-wy)**2)-((b.x-wx)**2+(b.y-wy)**2)).forEach((u,i)=>setMove(u,ts[i][0],ts[i][1],AM(u)))}}
  if(sea.length){let sx=wx,sy=wy;if(!swimPx(wx,wy)){const t=nearSwim(tl(wx),tl(wy),12);if(t){sx=(t[0]+.5)*TS;sy=(t[1]+.5)*TS}}const ts=groupTargets(sea.length,sx,sy,swimPx,40);[...sea].sort((a,b)=>((a.x-sx)**2+(a.y-sy)**2)-((b.x-sx)**2+(b.y-sy)**2)).forEach((u,i)=>setMove(u,ts[i][0],ts[i][1],AM(u)))}}
function lineTargets(units,wx,wy){let cx=0,cy=0;for(const u of units){cx+=u.x;cy+=u.y}cx/=units.length;cy/=units.length;let dx=wx-cx,dy=wy-cy;const d=Math.hypot(dx,dy)||1;dx/=d;dy/=d;const px=-dy,py=dx,sp=26,out=new Map();
  const back=u=>UNITS[u.type].rng>0||u.type==='worker'||u.type==='carv',per=Math.max(4,Math.ceil(Math.sqrt(units.length*3)));let row=0;
  for(const grp of[units.filter(u=>!back(u)),units.filter(back)])for(let i=0;i<grp.length;i+=per){const sl=grp.slice(i,i+per).sort((a,b)=>((a.x-cx)*px+(a.y-cy)*py)-((b.x-cx)*px+(b.y-cy)*py)),n=sl.length;
    sl.forEach((u,j)=>{const off=(j-(n-1)/2)*sp,x=wx+px*off-dx*row*sp,y=wy+py*off-dy*row*sp;out.set(u.id,freePx(x,y)?[x,y]:[wx,wy])});row++}
  return out}
function nearSwim(x,y,R){for(let r=0;r<=R;r++)for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++)if(Math.max(Math.abs(i-x),Math.abs(j-y))===r&&swim(i,j))return[i,j];return null}
function nearestRes(type,x,y,maxD,ex){let best=null,bd=maxD*maxD;for(const e of S.ents.values()){if(e.k!=='r'||e.amt<=0||(type&&e.type!==type)||e.id===ex)continue;const d=(e.x-x)**2+(e.y-y)**2;if(d<bd&&hasAdj(e)){bd=d;best=e}}return best}
function nearestDrop(tm,x,y){let best=null,bd=1e18;for(const e of S.ents.values()){if(e.k!=='b'||e.team!==tm||!e.done||!BLDS[e.type].drop)continue;const d=rectD(e,x,y);if(d<bd){bd=d;best=e}}return best}
function nearestBld(tm,x,y){let best=null,bd=1e18;for(const e of S.ents.values()){if(e.k!=='b'||e.team!==tm)continue;const d=(e.x-x)**2+(e.y-y)**2;if(d<bd){bd=d;best=e}}return best}
function nearestFoeBld(tm,x,y,only){let best=null,bd=1e18;for(const e of S.ents.values()){if(e.k!=='b'||!isEnemy(tm,e.team)||BLDS[e.type].wall||BLDS[e.type].soft||(only!==undefined&&e.team!==only))continue;const d=(e.x-x)**2+(e.y-y)**2;if(d<bd){bd=d;best=e}}return best}
function nearestEnemy(u,range){let best=null,bs=1e18;const mel=!(u.type&&UNITS[u.type].rng);for(const e of S.ents.values()){if(!isEnemy(u.team,e.team))continue;if(mel&&e.nav)continue;if(e.k==='b'&&(BLDS[e.type].wall||BLDS[e.type].soft))continue;const raw=e.k==='u'?Math.hypot(e.x-u.x,e.y-u.y):rectD(e,u.x,u.y);if(raw>range)continue;if(u.team===ME&&e.k==='u'&&!visAt(e))continue;
  const s=raw+(e.k==='b'?90:e.type==='worker'?25:e.type==='carv'?60:0);if(s<bs){bs=s;best=e}}return best}
function nearestEnemyUnit(tm,b,rng){let best=null,bd=1e18;for(const e of S.ents.values()){if(e.k!=='u'||!isEnemy(tm,e.team))continue;const d=rectD(b,e.x,e.y)+(e.type==='carv'?60:0);if(d<=rng&&d<bd){bd=d;best=e}}return best}

// ================= storm, notes =================
function stormI(){const s=S&&S.storm;if(RP||!s||S.t<s.at||S.t>s.until)return 0;return Math.min(1,(S.t-s.at)/3,(s.until-S.t)/3)}
const stormK=()=>1-.45*stormI();
function nightI(){if(!S||S.tut||ED)return 0;const t=RP?(RP.t||0):S.t,p=t%300;return p<195?0:p<210?(p-195)/15:p<282?1:p<297?1-(p-282)/15:0}
const envK=()=>stormK()*(1-.3*nightI());
function buzz(p){if(prefs.vib&&navigator.vibrate)try{navigator.vibrate(p)}catch(e){}}
function note(tm,msg,kind,go,snd){if(tm===ME){toast(msg,kind,go);if(snd)sfx(snd);if(snd==='alert'||snd==='drum')buzz([90,60,90])}else if(ROLE==='host'&&HUM.includes(tm))(EVQ[tm]=EVQ[tm]||[]).push([msg,kind||'',go||0,snd||''])}
const noteAll=(msg,kind,go,snd)=>{for(const t of HUM)note(t,msg,kind,go,snd)};

// ================= unit logic =================
function updUnit(u,dt){
  const d=UNITS[u.type];u.cd-=dt;if(u.hit>0)u.hit-=dt;if(u.atk>0)u.atk-=dt;u.mv=false;u.work=false;
  if(isHero(u.type)&&u.hp<u.mhp&&S.t-u.lh>6)u.hp=Math.min(u.mhp,u.hp+4*dt);
  if(!PX(u)(u.x,u.y)){unstick(u,dt);u.mv=true;return}
  if(d.cls==='ani'){updAnimal(u,dt);if(u.mv)u.an+=dt*11;return}
  if(u.guard&&(u.st==='idle'||u.st==='move'))guardTick(u,dt);
  if(u.exp&&u.st==='move'&&S.t-(u.et||0)>16)idle(u);
  switch(u.st){
    case 'idle':if(u.exp){exploreNext(u);break}if(u.type!=='worker'&&d.dmg)autoScan(u,dt,d.sight*TS*envK());else if(d.heal)healScan(u,dt);break;
    case 'move':if(followPath(u,dt)){if(u.type==='carv')carvArrive(u);else{if(u.unl){u.unl=0;unload(u)}idle(u)}}break;
    case 'amove':if(d.heal?healScan(u,dt):autoScan(u,dt,d.sight*TS*envK()))break;if(followPath(u,dt)){if(d.dmg&&Math.hypot(u.gx-u.x,u.gy-u.y)>3*TS&&breach(u))break;if(u.pat)patrolNext(u);else idle(u)}break;
    case 'board':doBoard(u,dt);break;
    case 'atk':doAttack(u,dt);break;
    case 'gather':doGather(u,dt);break;
    case 'ret':doReturn(u,dt);break;
    case 'build':doBuild(u,dt);break;
    case 'heal':doHeal(u,dt);break;
    case 'trade':doTrade(u,dt);break;
  }
  if(u.mv)u.an+=dt*11;
}
function autoScan(u,dt,range){u.scan-=dt;if(u.scan>0)return false;u.scan=.35;const t=nearestEnemy(u,range);if(t){const am=u.st==='amove';setAttack(u,t);u.am=am;return true}return false}
function hurtNear(u,R){let best=null,bs=1e18;for(const e of S.ents.values()){if(e.k!=='u'||e.id===u.id||e.nav||e.hp>=e.mhp||!friendly0(u.team,e.team)||UNITS[e.type].cls==='ani')continue;const d=Math.hypot(e.x-u.x,e.y-u.y);if(d>R)continue;const s=d+e.hp/e.mhp*140;if(s<bs){bs=s;best=e}}return best}
function healScan(u,dt){u.scan-=dt;if(u.scan>0)return false;u.scan=.5;const t=hurtNear(u,UNITS[u.type].sight*TS);if(!t)return false;const am=u.st==='amove';u.st='heal';u.tid=t.id;u.am=am;u.path=null;u.needPath=false;u.rp=0;u.tries=0;return true}
function doHeal(u,dt){const d=UNITS[u.type],t=S.ents.get(u.tid);
  if(!t||t.k!=='u'||t.hp<=0||t.hp>=t.mhp||t.nav){const n=hurtNear(u,d.sight*TS);if(n){u.tid=n.id;u.path=null;u.needPath=false;u.rp=0;u.tries=0;return}u.tid=0;if(u.am){u.st='amove';u.needPath=true;u.path=null;u.scan=.5}else{idle(u);u.scan=.5}return}
  if(Math.hypot(t.x-u.x,t.y-u.y)-d.r-UNITS[t.type].r<=d.hrng){u.path=null;u.needPath=false;u.tries=0;u.ang=Math.atan2(t.y-u.y,t.x-u.x);u.work=true;
    const k=t.hb===S.t?.5:1;t.hb=S.t;const amt=Math.min(t.mhp-t.hp,d.heal*dt*k);t.hp+=amt;if(u.team<NEU)S.stats[u.team].heal=(S.stats[u.team].heal||0)+amt;u.hacc=(u.hacc||0)+amt;if(u.hacc>=10){u.hacc=0;addFx('heal',t.x,t.y-UNITS[t.type].r)}return}
  u.rp-=dt;const idleP=!u.path&&!u.needPath;if(u.rp<=0||idleP){if(idleP&&++u.tries>8){u.tid=0;idle(u);return}u.rp=.6;setGoal(u,t.x,t.y)}followPath(u,dt)}
function breach(u){let best=null,bd=70;for(const e of S.ents.values()){if(e.k!=='b'||!BLDS[e.type].wall||!isEnemy(u.team,e.team))continue;const d=rectD(e,u.x,u.y);if(d<bd){bd=d;best=e}}
  if(!best)return false;u.st='atk';u.tid=best.id;u.rp=0;u.path=null;u.needPath=false;u.tries=0;return true}
function endAttack(u){if(u.am){u.st='amove';u.tid=0;u.needPath=true;u.path=null;u.scan=0}else{idle(u);u.scan=0}}
function doAttack(u,dt){
  const t=S.ents.get(u.tid);if(!t||t.hp<=0||t.k==='r'){endAttack(u);return}
  const d=UNITS[u.type],rng=d.rng||8,ed=edgeD(u,t);
  if(ed<=rng){u.path=null;u.needPath=false;u.tries=0;u.ang=Math.atan2(t.y-u.y,t.x-u.x);if(u.cd<=0){strike(u,t);u.cd=d.cd}return}
  u.rp-=dt;const idleP=!u.path&&!u.needPath;
  if(u.rp<=0||idleP){if(idleP&&++u.tries>8){endAttack(u);return}if(idleP&&u.tries>=2&&!BLDS[t.type]?.wall&&breach(u))return;u.rp=t.k==='u'?.6:4;const p=t.k==='u'?[t.x,t.y]:approachPt(t,u);setGoal(u,p[0],p[1])}
  followPath(u,dt);
}
function strike(u,t){const d=UNITS[u.type],bf=u.buff>S.t;u.atk=u.type==='cata'?.45:.25;
  if(d.proj){const sx=u.x+Math.cos(u.ang)*8,sy=u.y-(u.nav?14:8),D=Math.hypot(t.x-sx,t.y-sy);S.proj.push({k:d.proj,sx,sy,tx:t.x,ty:t.y,tid:t.id,t:0,dur:Math.max(.12,D/(d.proj==='stone'?250:d.proj==='arrow'?460:380)),at:u.type,team:u.team,src:u.id,bf,lv:u.lv||0});if(onScreen(u.x,u.y)&&seenE(u))sfx(d.proj==='arrow'?'bow':'throw')}
  else{damage(t,calcDmg(u.type,t,u.team,bf,u.lv),u);addFx('slash',(u.x+t.x)/2,(u.y+t.y)/2-4)}}
function calcDmg(at,t,tm,bf,lv){const U=UNITS[at],d=U||BLDS[at].atk,cls=t.k==='b'?'bld':UNITS[t.type].cls,m=(d.bonus&&d.bonus[cls])||1;let dmg=d.dmg*(U&&isHero(at)&&tm>=0&&tm<NEU?heroK(tm):1);
  const up=tm>=0&&tm<NEU?S.up[tm]:null;if(up){if(U){if(MELEE[at])dmg+=2*up.melee;else if(U.proj&&at!=='cata')dmg+=2*up.ranged}else dmg+=2*up.ranged}if(!U&&at==='tower'&&tm>=0&&trOf(tm)==='jabal')dmg+=3;
  let ar=t.k==='b'?BLDS[t.type].armor:UNITS[t.type].armor;if(t.k==='u'&&t.type!=='worker'&&t.team<NEU)ar+=S.up[t.team].armor;if(t.k==='u'&&isHero(t.type)&&t.team<NEU&&hlv(t.team)>=10)ar+=2;
  return Math.max(1,dmg*m*(bf?1.4:1)*(1+.15*(lv||0))-ar)}
function damage(t,amt,src){
  if(t.hp<=0||!S.ents.has(t.id))return;t.hp-=amt;t.hit=.12;t.lh=S.t;
  if(HUM.includes(t.team))alertHit(t);
  if(src&&src.hp>0&&S.ents.has(src.id)&&isEnemy(src.team,t.team)){if(t.k==='u'&&t.st==='idle'&&UNITS[t.type].dmg&&!(src.nav&&!UNITS[t.type].rng))setAttack(t,src);if(t.team<NEU)helpCall(t.team,t.x,t.y,src)}
  if(t.type==='gazelle'&&src&&t.hp>0){const a=Math.atan2(t.y-src.y,t.x-src.x),x=t.x+Math.cos(a)*3*TS,y=t.y+Math.sin(a)*3*TS;if(walkPx(x,y)){setGoal(t,x,y);t.st='move'}}
  if(onScreen(t.x,t.y)&&seenE(t))sfx('hit');
  if(t.hp<=0)kill(t,src);
}
function helpCall(tm,x,y,src){if(S.t-(helpT[tm]||-9)<.5)return;helpT[tm]=S.t;const sn=!!src.nav;for(const u of S.ents.values()){if(u.k!=='u'||u.team!==tm||u.type==='worker'||u.st!=='idle'||!UNITS[u.type].dmg||(sn&&!UNITS[u.type].rng))continue;if(Math.hypot(u.x-x,u.y-y)<9*TS)setAttack(u,src)}}
function kill(t,src){
  if(!S.ents.has(t.id))return;S.ents.delete(t.id);sel.delete(t.id);
  const st=src&&src.team>=0&&src.team<NEU&&isEnemy(src.team,t.team)?S.stats[src.team]:null;
  if(REC&&src!==null&&t.type!=='carv'&&t.team<NEU)REC.d.push(Math.round(t.x),Math.round(t.y),t.k==='b'?3:1);
  if(t.type==='gazelle'){if(src&&src.team>=0&&src.team<NEU)S.stats[src.team].hunt=(S.stats[src.team].hunt||0)+1;const m=mkRes('meat',clamp(tl(t.x),0,MW-1),clamp(tl(t.y),0,MH-1),140);for(const e of S.ents.values())if(e.k==='u'&&e.type==='worker'&&e.tid===t.id)setGather(e,m);addFx('death',t.x,t.y,{team:GZ});panelSig='';return}
  if(t.cargo&&t.cargo.length){const n=t.cargo.length;S.stats[t.team].lost+=n;note(t.team,`غرقت سفينة النقل ومعها ${n} من جيشك`,'bad');t.cargo=[]}
  if(t.k==='u'&&t.nav){if(st)st.sunk=(st.sunk||0)+1;if(onScreen(t.x,t.y)&&seenE(t))sfx('splash')}
  if(t.k==='b'&&(BLDS[t.type].wall||BLDS[t.type].soft)){markRect(t,0);wallMark(t,false);addFx('rubble',t.x,t.y,{s:1});if(S.t-(lastAlert['w'+t.team]??-99)>15){lastAlert['w'+t.team]=S.t;note(t.team,t.type==='ditch'?'انردم جزء من خندقك':`انهدم ${t.type==='gate'?'جزء من البوابة':t.type==='wtower'?'برج من سورك':'جزء من سورك'}`,'bad',[t.x,t.y])}if(onScreen(t.x,t.y)&&seenE(t))sfx('boom')}
  else if(t.k==='b'){markRect(t,0);if(st)st.bk++;if(st&&src.team===ME&&nightI()>.5)ach('night');S.stats[t.team].bl=(S.stats[t.team].bl||0)+1;addFx('rubble',t.x,t.y,{s:t.w});note(t.team,`انهدم ${BLDS[t.type].n}`,'bad');if(onScreen(t.x,t.y)&&seenE(t))sfx('boom')}
  else{if(t.type==='carv'){if(st){const r=S.res[src.team];r.food+=60;r.gold+=90;st.loot++;note(src.team,'نهبت حمل قافلة: +٩٠ ذهب و+٦٠ تمر','good',0,'loot')}}
    else{if(st){st.killed++;if(src.k==='u'){promote(src);if(isHero(src.type))st.hk=(st.hk||0)+1}}if(t.team<NEU)S.stats[t.team].lost++;if(isHero(t.type))note(t.team,'بطلك طاح! تقدر تدرّب بطل ثاني من القلعة','bad')}
    addFx('death',t.x,t.y,{team:t.team})}
  panelSig='';
}
function doGather(u,dt){
  if(u.carry>=CAP){toRet(u);return}
  let r=S.ents.get(u.rid);
  if(!r||r.amt<=0){r=nearestRes(u.rt||'food',u.x,u.y,12*TS)||(u.rt==='meat'?nearestRes('food',u.x,u.y,14*TS):null);if(!r){if(u.carry)toRet(u);else idle(u);return}u.rid=r.id;u.path=null;u.needPath=false;u.tries=0}
  u.rt=r.type;const rk=RK(r.type);
  if(u.carry&&u.ct!==rk){toRet(u);return}
  if(edgeD(u,r)<=8){u.path=null;u.needPath=false;u.tries=0;u.work=true;u.ang=Math.atan2(r.y-u.y,r.x-u.x);u.gt+=dt*(1+.2*S.up[u.team].gather)*(u.buff>S.t?1.5:1)*(rk==='food'&&trOf(u.team)==='waha'?1.15:1)*(rk==='food'&&seaI()===0?1.15:1);
    if(u.gt>=(r.type==='gold'?.62:r.type==='meat'?.36:.48)){u.gt=0;r.amt--;rDirty.add(r.id);u.carry++;u.ct=rk;if(r.amt<=0)deplete(r)}return}
  if(!u.path&&!u.needPath){if(++u.tries>5){const alt=nearestRes(r.type,u.x,u.y,12*TS,r.id);if(alt)setGather(u,alt);else idle(u);return}const p=approachPt(r,u);setGoal(u,p[0],p[1])}
  followPath(u,dt);
}
const rDirty=new Set();
function deplete(r){recGone(r.id);S.ents.delete(r.id);if(r.type!=='meat')markRect(r,0);sel.delete(r.id);rDirty.add(r.id);addFx('dust',r.x,r.y);panelSig=''}
function doReturn(u,dt){
  let b=S.ents.get(u.did);
  if(!b||!b.done||b.team!==u.team){b=nearestDrop(u.team,u.x,u.y);if(!b){idle(u);return}u.did=b.id;u.path=null;u.needPath=false}
  if(edgeD(u,b)<=8){const m=aiTeams.includes(u.team)?DIFF[S.diff].mul:1;S.res[u.team][u.ct]+=u.carry*m;S.stats[u.team][u.ct]+=u.carry;u.carry=0;u.tries=0;u.st='gather';u.path=null;u.needPath=false;return}
  if(!u.path&&!u.needPath){if(++u.tries>6){idle(u);return}const p=approachPt(b,u);setGoal(u,p[0],p[1])}
  followPath(u,dt);
}
function doBuild(u,dt){
  const b=S.ents.get(u.bid);if(!b||b.team!==u.team){if(!nextBuild(u))idle(u);return}
  if(b.done&&b.hp>=b.mhp){afterBuild(u,b);return}
  if(edgeD(u,b)<=8){u.path=null;u.needPath=false;u.tries=0;u.work=true;u.ang=Math.atan2(b.y-u.y,b.x-u.x);const d=BLDS[b.type];
    if(!b.done){b.prog+=dt/d.time;b.hp=Math.min(b.mhp,b.hp+b.mhp*.9*dt/d.time);if(b.prog>=1)complete(b)}else b.hp=Math.min(b.mhp,b.hp+b.mhp*dt/(d.time*2.5));return}
  if(!u.path&&!u.needPath){if(++u.tries>6){if(!nextBuild(u))idle(u);return}const p=approachPt(b,u);setGoal(u,p[0],p[1])}
  followPath(u,dt);
}
function afterBuild(u,b){if(nextBuild(u))return;const r=(u.rid&&S.ents.get(u.rid))||nearestRes(null,b.x,b.y,7*TS);if(r&&r.k==='r')setGather(u,r);else idle(u)}
function complete(b){b.done=true;b.prog=1;if(BLDS[b.type].soft)wallMark(b,true);if(b.type==='port'&&b.team===ME)ach('port');panelSig='';
  if(b.type==='wonder'){const C=S.camp&&CM();b.wt=S.t+(C&&C.obj.wt||600);b.sn=true;b.sg=1;const mn=arN(Math.round((b.wt-S.t)/60));for(const t of HUM)note(t,S.ally[t]===S.ally[b.team]?`خلصت ${t===b.team?'عجيبتك':'عجيبة حليفك'}! احموها ${mn} دقايق وتفوزون`:`${teamName(b.team)} خلص بناء عجيبة! اهدمها قبل ${mn} دقايق`,t===b.team||S.ally[t]===S.ally[b.team]?'good':'bad',[b.x,b.y],'fanfare');return}
  note(b.team,`خلص بناء ${BLDS[b.type].n}`,'',0,'done')}
function useAbil(h){const r=useAbil0(h);if(r===true){const st=S.stats[h.team];st.ab=(st.ab||0)+1;if(hlv(h.team)>=3)h.cry=S.t+(h.cry-S.t)*.85}return r}
function useAbil0(h){if(!h||!isHero(h.type)||h.cry>S.t)return false;
  if(h.type==='heroA'){let t=S.ents.get(h.tid);if(!t||t.k==='r'||!isEnemy(h.team,t.team)||Math.hypot(t.x-h.x,t.y-h.y)>9*TS)t=nearestEnemy(h,8*TS);if(!t){note(h.team,'ما فيه عدو قريب ترمي عليه','bad');return false}
    h.cry=S.t+ABIL.heroA.cd;const fs=[];for(const e of S.ents.values()){if(!isEnemy(h.team,e.team))continue;const d=e.k==='u'?Math.hypot(e.x-t.x,e.y-t.y):rectD(e,t.x,t.y);if(d<2.6*TS)fs.push(e)}
    fs.slice(0,12).forEach((e,i)=>{for(let k=0;k<2;k++){const sx=h.x+(Math.random()-.5)*20,sy=h.y-10,D=Math.hypot(e.x-sx,e.y-sy);S.proj.push({k:'arrow',sx,sy,tx:e.x+(Math.random()-.5)*14,ty:e.y+(Math.random()-.5)*14,tid:e.id,t:-(i*.04+k*.15),dur:Math.max(.3,D/380),at:'heroA',team:h.team,src:h.id,dmg:e.k==='b'?10:17})}});
    h.ang=Math.atan2(t.y-h.y,t.x-h.x);h.atk=.25;addFx('ring',t.x,t.y,{c:'#ffd24a'});if(onScreen(h.x,h.y)&&seenE(h))sfx('volley');return true}
  if(h.type==='heroM'){h.cry=S.t+ABIL.heroM.cd;const r=S.res[h.team],st=S.stats[h.team];r.gold+=200;r.food+=100;st.gold+=200;st.food+=100;
    for(const e of S.ents.values())if(e.k==='u'&&e.team===h.team&&e.type==='worker'&&Math.hypot(e.x-h.x,e.y-h.y)<8*TS)e.buff=S.t+20;
    addFx('coin',h.x,h.y-34,{v:200});addFx('cry',h.x,h.y);note(h.team,'كنز التاجر: +٢٠٠ ذهب و+١٠٠ تمر، والعمّال حوله يجمعون أسرع','good',0,'loot');return true}
  h.cry=S.t+ABIL.hero.cd;for(const e of S.ents.values())if(e.k==='u'&&e.team===h.team&&e.type!=='worker'&&Math.hypot(e.x-h.x,e.y-h.y)<7*TS)e.buff=S.t+12;
  addFx('cry',h.x,h.y);if(onScreen(h.x,h.y)&&seenE(h))sfx('cry');return true}
const warCry=useAbil;

// ================= animals, guards, patrols, ships =================
function updAnimal(u,dt){
  if(u.type==='gazelle'){if(u.st==='move'){if(followPath(u,dt))idle(u);return}u.wt=(u.wt||0)-dt;if(u.wt<=0){u.wt=4+Math.random()*7;const a=Math.random()*PI2,r=Math.random()*3*TS,x=u.hx+Math.cos(a)*r,y=u.hy+Math.sin(a)*r;if(walkPx(x,y)){setGoal(u,x,y);u.st='move'}}return}
  const hd=Math.hypot(u.x-u.hx,u.y-u.hy);
  if(u.st==='atk'){const t=S.ents.get(u.tid);if(!t||hd>12*TS){u.tid=0;setGoal(u,u.hx,u.hy);u.st='move';return}doAttack(u,dt);return}
  if(u.st==='move'){if(followPath(u,dt))idle(u)}
  else if(hd>2.5*TS){setGoal(u,u.hx,u.hy);u.st='move'}
  else if(u.hp<u.mhp&&S.t-u.lh>5)u.hp=Math.min(u.mhp,u.hp+2*dt);
  u.scan-=dt;if(u.scan>0)return;u.scan=.5;let best=null,bd=1e9;
  for(const e of S.ents.values()){if(e.k!=='u'||e.team>=GZ||e.nav||!isEnemy(WF,e.team))continue;if(Math.hypot(e.x-u.hx,e.y-u.hy)>5*TS)continue;const dd=Math.hypot(e.x-u.x,e.y-u.y);if(dd<bd){bd=dd;best=e}}
  if(best){setAttack(u,best);u.am=false;if(!u.howl||S.t-u.howl>30){u.howl=S.t;note(best.team,'ذياب تهاجم جماعتك!','bad',[best.x,best.y],'howl')}}}
function spawnAnimals(seed){if(S.tut)return;const R=mulberry(seed^0x2f1e5),rots=S.sym===4?[0,1,2,3]:[0,2],bc0=S.teams.map(t=>{const p=baseOf(t);return[p[0]+1.5,p[1]+1.5]});
  const herd=(fx,fy,type,n,minD)=>{for(const r of rots){const p=rotP(Math.round(MW*fx),Math.round(MH*fy),1,r),q=nearWalk(p[0],p[1],5);if(!q||bc0.some(c=>Math.hypot(q[0]-c[0],q[1]-c[1])<minD))continue;
    for(let i=0;i<n;i++){const s=nearWalk(q[0]+(i%3)-1,q[1]+((i/3)|0),3)||q,u=mkUnit(type,type==='wolf'?WF:GZ,(s[0]+.5)*TS,(s[1]+.5)*TS);u.hx=(q[0]+.5)*TS;u.hy=(q[1]+.5)*TS;u.ang=R()*PI2;u.wt=R()*5}}};
  herd(.3+R()*.06,.8-R()*.05,'gazelle',4,6);herd(.5,.62+R()*.06,'gazelle',4,8);
  herd(.2,.45,'wolf',S.diff==='easy'?2:3,14);if(MW>=80)herd(.62,.86,'wolf',3,14)}
function guardTick(u,dt){u.gq=(u.gq||0)-dt;if(u.gq>0)return;u.gq=.5;const g=S.ents.get(u.guard);
  if(!g||g.k!=='u'||g.hp<=0){u.guard=0;if(u.st==='move')idle(u);return}
  if(UNITS[u.type].dmg){const t=nearestEnemy({team:u.team,type:u.type,x:g.x,y:g.y},5*TS);if(t){setAttack(u,t);return}}
  const a=(u.id*2.4)%PI2,gx=g.x+Math.cos(a)*38,gy=g.y+Math.sin(a)*26;
  if(Math.hypot(u.x-gx,u.y-gy)>44&&(u.st!=='move'||Math.hypot(u.gx-gx,u.gy-gy)>48)){setGoal(u,gx,gy);u.st='move'}}
function patrolNext(u){const p=u.pat;p.l=1-p.l;setGoal(u,p.l?p.bx:p.ax,p.l?p.by:p.ay);u.st='amove';u.am=true}
function setBoard(u,s){u.st='board';u.tid=s.id;u.path=null;u.needPath=false;u.tries=0;u.rp=0;u.bq=[];u.pat=null;u.guard=0}
function cargoPop(s){let n=0;for(const c of s.cargo||[])n+=UNITS[c.type].pop;return n}
function doBoard(u,dt){const s=S.ents.get(u.tid);if(!s||s.k!=='u'||s.type!=='transport'||s.team!==u.team){idle(u);return}
  if(Math.hypot(s.x-u.x,s.y-u.y)<UNITS[u.type].r+UNITS.transport.r+30){if(cargoPop(s)+UNITS[u.type].pop>UNITS.transport.cap){note(u.team,'سفينة النقل مليانة','bad');idle(u);return}
    S.ents.delete(u.id);sel.delete(u.id);idle(u);u.mv=false;(s.cargo=s.cargo||[]).push(u);panelSig='';if(u.team===ME)sfx('ok');return}
  u.rp-=dt;const idleP=!u.path&&!u.needPath;if(u.rp<=0||idleP){if(idleP&&++u.tries>10){note(u.team,'ما قدروا يوصلون للسفينة، قرّبها من البر','bad');idle(u);return}u.rp=1;setGoal(u,s.x,s.y)}
  followPath(u,dt)}
function unload(s){if(!s.cargo||!s.cargo.length)return false;const cx=tl(s.x),cy=tl(s.y),tiles=[];
  for(let r=1;r<=3&&tiles.length<s.cargo.length;r++)for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++)if(Math.max(Math.abs(x-cx),Math.abs(y-cy))===r&&walk(x,y))tiles.push([x,y]);
  if(!tiles.length){note(s.team,'السفينة بعيدة عن البر، قرّبها من الساحل','bad');return false}
  const out=s.cargo.splice(0);out.forEach((u,i)=>{const t=tiles[i%tiles.length];u.x=(t[0]+.5)*TS+(Math.random()-.5)*8;u.y=(t[1]+.5)*TS+(Math.random()-.5)*8;idle(u);S.ents.set(u.id,u)});
  note(s.team,`نزّلت السفينة ${out.length} من جيشك`,'good',0,'ok');panelSig='';return true}
function waterComps(){const N=MW*MH;wcomp=new Int32Array(N).fill(-1);wsize=[];
  for(let i=0;i<N;i++){if(terr[i]!==1||wcomp[i]>=0)continue;const id=wsize.length,q=[i];let n=0;wcomp[i]=id;
    while(q.length){const c=q.pop();n++;const x=c%MW,y=(c/MW)|0;for(let k=0;k<4;k++){const nx=x+DX[k],ny=y+DY[k];if(!inMap(nx,ny))continue;const j=idx(nx,ny);if(terr[j]===1&&wcomp[j]<0){wcomp[j]=id;q.push(j)}}}wsize.push(n)}}
function portSea(b){let best=-1;for(const[x,y]of ringTiles(b,1))if(inMap(x,y)&&terr[idx(x,y)]===1){const c=wcomp[idx(x,y)];if(c>=0&&wsize[c]>=70&&(best<0||wsize[c]>wsize[best]))best=c}return best}
const compAt=(x,y)=>wcomp[idx(clamp(tl(x),0,MW-1),clamp(tl(y),0,MH-1))];
function spawnWater(b,tx,ty){const c=portSea(b);let best=null,bd=1e18;for(let r=1;r<=3;r++)for(const[x,y]of ringTiles(b,r)){if(!swim(x,y)||wcomp[idx(x,y)]!==c)continue;const px=(x+.5)*TS,py=(y+.5)*TS,d=(px-tx)**2+(py-ty)**2;if(d<bd){bd=d;best=[px,py]}}return best}

// ================= caravans =================
function spawnCaravan(){
  const hz=Math.random()<.5;let a=hz?[1,MH/2|0]:[MW/2|0,1],b=hz?[MW-2,MH/2|0]:[MW/2|0,MH-2];if(Math.random()<.5)[a,b]=[b,a];
  const pa=nearWalk(a[0],a[1],6),pb=nearWalk(b[0],b[1],6);if(!pa||!pb)return;
  let lead=null;for(let i=0;i<3;i++){const p=nearWalk(pa[0]+(hz?0:i-1),pa[1]+(hz?i-1:0),3)||pa,u=mkUnit('carv',NEU,(p[0]+.5)*TS,(p[1]+.5)*TS);u.life=S.t+260;u.ex=(pb[0]+.5)*TS;u.ey=(pb[1]+.5)*TS;setMove(u,u.ex,u.ey,false);if(!lead)lead=u}
  noteAll('قافلة تجارية تمر بالخريطة، انهبها قبل لا توصل!','good',{id:lead.id},'cara');
}
function carvArrive(u){const near=Math.hypot(u.x-u.ex,u.y-u.ey)<3*TS;
  if(u.team!==NEU){if(near){S.ents.delete(u.id);sel.delete(u.id);if(S.camp){S.camp.arrived=(S.camp.arrived||0)+1;note(u.team,'وصل جمل للميناء!','good',0,'loot')}}else{setGoal(u,u.ex,u.ey);u.st='move'}return}
  if(near||++u.tries>5||S.t>u.life){S.ents.delete(u.id);sel.delete(u.id);return}setGoal(u,u.ex,u.ey);u.st='move'}

// ================= scouts and trade caravans =================
function exploreNext(u){const SZ=8,nx=Math.ceil(MW/SZ),ny=Math.ceil(MH/SZ);u.ev=u.ev||[];const seen=new Set(u.ev),ex=u.team===ME?S.explored:null;let best=null,bs=1e18;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i;if(seen.has(k))continue;const cx=Math.min(MW-1,i*SZ+(SZ>>1)),cy=Math.min(MH-1,j*SZ+(SZ>>1));let s=Math.hypot(cx*TS-u.x,cy*TS-u.y);if(ex&&ex[idx(cx,cy)])s+=40*TS;if(s<bs){bs=s;best=[k,cx,cy]}}
  if(!best){u.exp=0;u.ev=[];idle(u);note(u.team,'الكشّاف خلص جولته على الخريطة','',[u.x,u.y]);return}
  u.ev.push(best[0]);u.et=S.t;const p=nearWalk(best[1],best[2],4);if(!p)return;setMove(u,(p[0]+.5)*TS,(p[1]+.5)*TS,false);u.exp=1}
const MKT=e=>!!(e&&e.k==='b'&&e.type==='market'&&e.done);
function tradeRoute(tm,home){let best=null,bd=14*TS;for(const e of S.ents.values()){if(!MKT(e)||e.id===home.id||!friendly0(tm,e.team))continue;const d=Math.hypot(e.x-home.x,e.y-home.y);if(d>bd){bd=d;best=e}}return best}
function homeMkt(u){let best=null,bd=1e18;for(const e of S.ents.values()){if(!MKT(e)||e.team!==u.team)continue;const d=(e.x-u.x)**2+(e.y-u.y)**2;if(d<bd){bd=d;best=e}}return best}
function setTrade(u,b){const a=homeMkt(u);if(!a)return 'none';if(b&&(!MKT(b)||!friendly0(u.team,b.team)||b.id===a.id||Math.hypot(b.x-a.x,b.y-a.y)<14*TS))b=null;b=b||tradeRoute(u.team,a);if(!b)return 'far';
  u.st='trade';u.ma=a.id;u.mb=b.id;u.leg=0;u.tid=0;u.path=null;u.needPath=false;u.tries=0;u.bq=[];u.pat=null;u.guard=0;return true}
const tradeGain=(a,b)=>Math.round(Math.hypot(a.x-b.x,a.y-b.y)/TS*.42*(a.team!==b.team?1.25:1));
function doTrade(u,dt){const a=S.ents.get(u.ma),b=S.ents.get(u.mb);
  if(!MKT(a)||!MKT(b)||!friendly0(u.team,a.team)||!friendly0(u.team,b.team)){if(setTrade(u,null)!==true){idle(u);note(u.team,'جمل التجارة وقف: ما فيه سوق بعيد يروح له','bad',[u.x,u.y])}return}
  const t=u.leg?a:b;
  if(edgeD(u,t)<=12||(!u.path&&!u.needPath&&rectD(t,u.x,u.y)<=TS*1.8)){const g=tradeGain(a,b);S.res[u.team].gold+=g;S.stats[u.team].gold+=g;S.stats[u.team].tg=(S.stats[u.team].tg||0)+g;if(friendly(u.team)&&onScreen(t.x,t.y))addFx('coin',t.x,t.y-30,{v:g});u.leg^=1;u.path=null;u.needPath=false;u.tries=0;return}
  if(!u.path&&!u.needPath){if(++u.tries>8){idle(u);return}const p=approachPt(t,u);setGoal(u,p[0],p[1])}
  followPath(u,dt)}
function aiTraders(tm,units,blds,RS){if(S.diff==='easy')return;const mk=blds.find(MKT);if(!mk)return;const trs=units.filter(u=>u.type==='trader');for(const u of trs)if(u.st==='idle')setTrade(u,null);
  if(!mk.q.length&&trs.length<(S.diff==='normal'?3:5)&&RS.food>220&&RS.gold>140&&POP[tm].c-POP[tm].u>3&&tradeRoute(tm,mk))train(mk,'trader')}

// ================= seasons =================
const SEAS=[{n:'الربيع',d:'النخل يزيد تمره، والعمّال يجمعون التمر أسرع',c:'#8fd06a',tint:'rgba(110,190,80,'},{n:'الصيف',d:'الحر يبطّئ الجيش شوي، إلا الهجّانة والجمال',c:'#f0a23a',tint:'rgba(255,165,55,'},{n:'الخريف',d:'القوافل التجارية تمر أكثر',c:'#d48a4a',tint:'rgba(200,120,60,'},{n:'الشتاء',d:'السيول تجي أكثر بالوادي',c:'#9cc0ee',tint:'rgba(130,160,215,'}];
const SEAL=240,HOT={camel:1,camelA:1,trader:1,carv:1};
const seaI=()=>S&&S.sea?Math.floor((RP?RP.t||0:S.t)/SEAL)%4:-1;
const seaSpd=u=>S.sea&&!u.nav&&!HOT[u.type]&&Math.floor(S.t/SEAL)%4===1&&UNITS[u.type].cls!=='ani'?.9:1;
function seaTick(){const s=seaI();if(s<0||s===S.sn)return;const first=S.sn==null;S.sn=s;if(first&&S.t<5)return;
  noteAll(`جا ${SEAS[s].n}: ${SEAS[s].d}`,'',0,'done');
  if(s===2&&S.carv)S.carv.next=Math.min(S.carv.next,S.t+15);
  if(s===3&&S.fl&&!S.fl.on&&!S.fl.w)S.fl.next=Math.min(S.fl.next,S.t+50)}
function springTick(){if(seaI()!==0)return;for(const e of S.ents.values())if(e.k==='r'&&e.type==='food'&&e.amt>0&&e.amt<e.mamt){e.amt++;rDirty.add(e.id)}}
function drawSeason(){const s=seaI();if(s<0||ED)return;const ph=(RP?RP.t||0:S.t)%SEAL,f=Math.min(1,ph/8,(SEAL-ph)/8),a=[.06,.08,.05,.1][s]*f;if(a<=0)return;ctx.fillStyle=SEAS[s].tint+a.toFixed(3)+')';ctx.fillRect(0,0,W,H)}

// ================= diplomacy (free-for-all) =================
const dipMode=()=>!!(S&&!S.camp&&(S.mode==='ffa'||S.mode==='ffa4'));
const trK=(a,b)=>a*4+b;
const truceOn=(a,b)=>!!(S.tr&&a<4&&b<4&&S.tr[a*4+b]>S.t);
function dipPow(t){let p=0;for(const e of S.ents.values()){if(e.team!==t)continue;if(e.k==='u'){if(e.type!=='worker'&&e.type!=='trader'){const c=UNITS[e.type].cost;p+=(c.food||0)+(c.gold||0)}}else if(e.k==='b')p+=e.done?60:20}return p}
function calm(a,b){const x=t=>t===a||t===b;for(const e of S.ents.values()){if(!x(e.team))continue;const t=e.tid&&S.ents.get(e.tid);if(!t||!x(t.team)||t.team===e.team)continue;if(e.k==='u'&&e.st==='atk')endAttack(e);else if(e.k==='b')e.tid=0}
  for(const t of[a,b]){const ai=S.ai[t];if(ai&&x(ai.tgt)){ai.tgt=-1;ai.tgtB=0}}}
function dip(tm,to,k){to=+to;if(!dipMode()||!S.teams.includes(to)||to===tm||S.dead.includes(to)||S.dead.includes(tm)||HUM.includes(to)||!S.ai[to])return 'no';
  const who=teamName(to);if(S.ally[to]===S.ally[tm])return 'ally';S.dc=S.dc||[0,0,0,0];if(S.t<S.dc[to]){note(tm,`${who} ما يبي يتكلم معك الحين، جرّب بعد ${arN(Math.ceil(S.dc[to]-S.t))} ثانية`,'bad');return 'wait'}
  const me=dipPow(tm),them=dipPow(to),alive=S.teams.filter(t=>!S.dead.includes(t)),others=alive.filter(t=>t!==tm&&t!==to&&S.ally[t]!==S.ally[to]&&S.ally[t]!==S.ally[tm]),top=Math.max(0,...others.map(dipPow)),groups=new Set(alive.map(t=>S.ally[t])).size;
  if(k==='truce'){if(truceOn(tm,to))return 'on';if(me>=them*.55||top>them*1.1){S.tr=S.tr||new Array(16).fill(0);S.trn=S.trn||new Array(16).fill(0);S.tr[trK(tm,to)]=S.tr[trK(to,tm)]=S.t+240;S.trn[trK(tm,to)]=1;calm(tm,to);note(tm,`${who} وافق على هدنة ٤ دقايق: ما تتقاتلون لين تخلص`,'good',0,'done');return true}}
  else if(k==='ally'){if(groups>=3&&them<Math.max(me,top)&&(top>Math.max(me,them)*.9||me>=them*1.3)){S.ally[to]=S.ally[tm];if(S.tr)S.tr[trK(tm,to)]=S.tr[trK(to,tm)]=0;calm(tm,to);
    for(const t of HUM)if(t!==tm&&S.ally[t]!==S.ally[tm])note(t,`${teamName(tm)} و${who} تحالفوا ضدكم`,'bad');note(tm,`${who} صار حليفك! تشوفون اللي يشوفه بعض، وتفوزون سوا`,'good',0,'fanfare');panelSig='';return true}}
  S.dc[to]=S.t+60;note(tm,`${who} رفض ${k==='ally'?'التحالف. يقول: ما نحتاجكم الحين':'الهدنة. يقول: أنتم أضعف من إننا نوقف'}. جرّب بعد دقيقة`,'bad');return false}
function truceTick(){if(!S.trn)return;for(let k=0;k<16;k++)if(S.trn[k]&&S.tr[k]<=S.t){S.trn[k]=0;note(k>>2,`خلصت الهدنة مع ${teamName(k&3)}! انتبه لحدودك`,'bad',0,'alert')}}

// ================= veterans, ports, achievements =================
const LVN=['','نجمة','نجمتين','٣ نجوم'];
function promote(u){if(!u||u.k!=='u'||u.type==='worker'||u.type==='carv'||!S.ents.has(u.id))return;u.xp=(u.xp||0)+1;const lv=u.xp>=9?3:u.xp>=5?2:u.xp>=2?1:0;
  if(lv>(u.lv||0)){const nm=Math.round(UNITS[u.type].hp*(1+.1*lv)*(isHero(u.type)?heroK(u.team):1));u.hp+=nm-u.mhp;u.mhp=nm;u.lv=lv;addFx('ring',u.x,u.y,{c:'#ffd24a'});if(u.team===ME&&onScreen(u.x,u.y))sfx('loot')}}
function nearWater(tx,ty,w,h){for(let y=ty-1;y<=ty+h;y++)for(let x=tx-1;x<=tx+w;x++)if(inMap(x,y)&&terr[idx(x,y)]===1)return true;return false}
function seaNear(tx,ty,w,h){for(let y=ty-1;y<=ty+h;y++)for(let x=tx-1;x<=tx+w;x++)if(inMap(x,y)&&terr[idx(x,y)]===1){const c=wcomp[idx(x,y)];if(c>=0&&wsize[c]>=70)return true}return false}
const portOk=(tx,ty)=>canPlace('port',tx,ty,0,false)&&seaNear(tx,ty,2,2);
function aiPort(tm,home,workers){const d=BLDS.port,c=bc(tm,'port');if(!afford(tm,c))return false;let best=null,bd=1e9;
  for(let y=Math.max(1,home.ty-44);y<=Math.min(MH-3,home.ty+44);y++)for(let x=Math.max(1,home.tx-44);x<=Math.min(MW-3,home.tx+44);x++){const dd=Math.hypot(x-home.tx,y-home.ty);if(dd>=bd||dd>44||!portOk(x,y))continue;bd=dd;best=[x,y]}
  if(!best)return 'none';pay(tm,c);const b=mkBld('port',tm,best[0],best[1],false);const w=workers.filter(w=>w.st!=='build').sort((a,c)=>((a.x-b.x)**2+(a.y-b.y)**2)-((c.x-b.x)**2+(c.y-b.y)**2))[0];if(w)setBuild(w,b);return true}
let achNew=[],lootSeen=0,sunkSeen=0,huntSeen=0;
function ach(id){if(AS.u[id])return;AS.u[id]=Date.now();store.set('rimal-ach',AS);const a=ACH.find(x=>x[0]===id);if(!a)return;achNew.push(a[1]);if(running){toast('إنجاز جديد: '+a[1],'ach');sfx('loot')}}
function achTick(){if(!S||!running||RP)return;let army=0;for(const e of S.ents.values()){if(e.k!=='u'||e.team!==ME)continue;if(e.type!=='worker'&&e.type!=='carv')army++;if(e.lv>=3)ach('vet');if(e.type==='hero'&&e.xp>=10)ach('hero')}
  if(army>=40)ach('army');if(UK.every(k=>S.up[ME][k]>=2))ach('smith');
  const L=S.stats[ME].loot||0;if(L>lootSeen){AS.loot+=L-lootSeen;lootSeen=L;store.set('rimal-ach',AS);if(AS.loot>=10)ach('raider')}
  const SK=S.stats[ME].sunk||0;if(SK>sunkSeen){AS.sunk+=SK-sunkSeen;sunkSeen=SK;store.set('rimal-ach',AS);if(AS.sunk>=10)ach('sink')}
  if((S.stats[ME].heal||0)>=1000)ach('medic');dqTick();
  const HK=S.stats[ME].hunt||0;if(HK>huntSeen){AS.hunt+=HK-huntSeen;huntSeen=HK;store.set('rimal-ach',AS);if(AS.hunt>=15)ach('hunt')}}
function winAch(st){const C=S.camp&&CM();ach('first');dqAdd('win',1);
  if(NETM[S.mode]){const r0=rankOf(prefs.ow||0);prefs.ow=(prefs.ow||0)+1;store.set(PREF,prefs);const r1=rankOf(prefs.ow);if(r1>r0)S.rankUp=r1;if(r1>=RANKS.length-1)ach('sheikh')}
  if(!C){if((S.diff==='hard'||S.diff==='expert')&&!NETM[S.mode])ach('hard');if(S.diff==='expert'&&!NETM[S.mode])ach('expert');if(!(st.bl>0))ach('flawless');if(S.t<600)ach('fast');if(S.mode==='two')ach('two')}
  if(S.wby!=null&&S.ally[S.wby]===S.ally[ME])ach('wonder');if(S.daily)ach('daily');if(S.cmap)ach('maker');
  if(S.mode==='ffa'||S.mode==='ffa4')ach('ffa');if(S.mode==='online'||S.mode==='ffa4'||S.mode==='team4')ach('online');if(S.mode==='coop')ach('coop');if(C&&S.camp.i===CAMPS[S.camp.c||0].m.length-1)ach(CAMPS[S.camp.c||0].a)}
function wonderInfo(){let w=null;if(!S)return null;for(const e of S.ents.values())if(e.k==='b'&&e.type==='wonder'&&e.done&&e.wt&&(friendly(e.team)||e.sn)&&(!w||e.wt<w.wt))w=e;return w}

// ================= campaign =================
const aiD=()=>{const D=DIFF[S.diff],C=S.camp&&CM();return C&&C.ai?Object.assign({},D,C.ai):D};
function campSetup(C){const k=[...S.ents.values()].find(e=>e.k==='b'&&e.team===0&&e.type==='keep'),s=C.start||{};
  if(s.food){S.res[0].food=s.food;S.res[0].gold=s.gold}
  if(s.hero){const h=spawnTile(k,WW/2,WH/2);heroBoost(mkUnit('hero',0,h[0],h[1]));S.camp.hero=1;const sp=findSpot('house',k.tx+1,k.ty+1,3,10);if(sp)mkBld('house',0,sp[0],sp[1],true)}
  (s.blds||[]).forEach(t=>{const sp=t==='port'?portSpot(k):findSpot(t,k.tx+1,k.ty+1,t==='tower'?3:4,12,t==='tower'?[MW/2,MH/2]:null);if(sp)mkBld(t,0,sp[0],sp[1],true)});
  (s.army||[]).forEach((t,i)=>{const p=spawnTile(k,WW/2+i*40,WH/2-i*40);mkUnit(t,0,p[0],p[1])});
  if(s.foe)for(const t of aiTeams){const fk=[...S.ents.values()].find(e=>e.k==='b'&&e.team===t&&e.type==='keep');s.foe.forEach((u,i)=>{const p=spawnTile(fk,WW/2+i*30,WH/2-i*30);mkUnit(u,t,p[0],p[1])});const sp=findSpot('tower',fk.tx+1,fk.ty+1,3,8,[k.tx,k.ty]);if(sp)mkBld('tower',t,sp[0],sp[1],true);const bs=findSpot('barracks',fk.tx+1,fk.ty+1,4,10);if(bs)mkBld('barracks',t,bs[0],bs[1],true)}
  if(s.ships){const pt=[...S.ents.values()].find(e=>e.k==='b'&&e.team===0&&e.type==='port');if(pt)s.ships.forEach((t,i)=>{const p=spawnWater(pt,WW/2+i*60,WH/2);if(p)mkUnit(t,0,p[0],p[1])})}
  if(s.gaz)for(let i=0;i<s.gaz;i++){const a=i*2.1+.5,q=nearWalk(Math.round(k.tx+1+Math.cos(a)*9),Math.round(k.ty+1+Math.sin(a)*9),5);if(q)for(let j=0;j<4;j++){const p=nearWalk(q[0]+j%2,q[1]+(j>>1),3)||q,u=mkUnit('gazelle',GZ,(p[0]+.5)*TS,(p[1]+.5)*TS);u.hx=(q[0]+.5)*TS;u.hy=(q[1]+.5)*TS}}
  for(const t of aiTeams){const fk=[...S.ents.values()].find(e=>e.k==='b'&&e.team===t&&e.type==='keep');if(!fk)continue;
    if(s.foePort){const pp=[...S.ents.values()].find(e=>e.k==='b'&&e.team===0&&e.type==='port'),sp=portSpot(fk,pp?portSea(pp):null);if(sp){const fp=mkBld('port',t,sp[0],sp[1],true);const q=spawnWater(fp,WW/2,WH/2);if(q)mkUnit('warship',t,q[0],q[1])}}
    for(let i=0;i<(s.foeTowers||0);i++){const sp=findSpot('tower',fk.tx+1,fk.ty+1,3+i,9+i,[k.tx,k.ty]);if(sp)mkBld('tower',t,sp[0],sp[1],true)}}
  if(C.passive)for(const t of aiTeams)S.ai[t].passive=true;
  if(C.obj.k==='escort'){const a=nearWalk(MW-4,MH-4,34),b=nearWalk(3,3,34);if(a&&b){S.camp.src=a;S.camp.dest=[(b[0]+.5)*TS,(b[1]+.5)*TS]}}}
function portSpot(k,comp){let best=null,bd=1e9;for(let y=Math.max(1,k.ty-50);y<=Math.min(MH-3,k.ty+50);y++)for(let x=Math.max(1,k.tx-50);x<=Math.min(MW-3,k.tx+50);x++){const dd=Math.hypot(x-k.tx,y-k.ty);if(dd>=bd||!portOk(x,y))continue;const c=portSea({tx:x,ty:y,w:2,h:2});if(c<0||(comp!=null&&comp>=0&&c!==comp))continue;bd=dd;best=[x,y]}return best}
function spawnEscort(){const c=S.camp;c.esc=1;if(!c.src)return;let lead=null;
  for(let i=0;i<3;i++){const p=nearWalk(c.src[0]-i,c.src[1]-i,4)||c.src,u=mkUnit('carv',0,(p[0]+.5)*TS,(p[1]+.5)*TS);u.ex=c.dest[0];u.ey=c.dest[1];u.life=1e9;setMove(u,u.ex,u.ey,false);if(!lead)lead=u}
  note(0,'طلعت القافلة! احمها لين توصل للعلم الذهبي','good',{id:lead.id},'cara')}
function campEnd(win,why){S.camp.why=why||'';S.over=true;S.win=win?S.ally[0]:-1;endGame(win)}
function campTick(){const c=S.camp,o=CM().obj,st=S.stats[0];
  if(o.k==='sink'){if((st.sunk||0)>=o.n)campEnd(true);return}
  if(o.k==='keep'){if(![...S.ents.values()].some(e=>e.k==='b'&&e.type==='keep'&&isEnemy(0,e.team)))campEnd(true);return}
  if(o.k==='wonder'){const w=[...S.ents.values()].find(e=>e.k==='b'&&e.team===0&&e.type==='wonder');if(w&&w.done){c.wd=1;if(S.t>=w.wt)campEnd(true)}else if(c.wd&&!w)campEnd(false,'انهدمت العجيبة قبل لا يخلص الوقت.');return}
  if(o.k==='collect'){if(st.food>=o.food&&st.gold>=o.gold&&hasDone(0,o.bld))campEnd(true)}
  else if(o.k==='survive'){if(!myBlds('keep').length)campEnd(false,'طاحت قلعتك قبل لا يخلص الوقت.');else if(S.t>=o.t)campEnd(true)}
  else if(o.k==='escort'){if(!c.esc){if(S.t>=o.delay)spawnEscort()}else{let n=0;for(const e of S.ents.values())if(e.type==='carv'&&e.team===0){n++;if(e.st==='idle')setMove(e,e.ex,e.ey,false)}
    if(!n)campEnd(c.arrived>0,'القبيلة نهبت القافلة كلها قبل لا توصل.')}}
  else if(o.k==='hero'){if(c.hero&&!heroOf(0))campEnd(false,'طاح بطلك، وانكسرت همّة الجيش.');else if(![...S.ents.values()].some(e=>e.k==='b'&&e.type==='keep'&&isEnemy(0,e.team)))campEnd(true)}}
function objText(){const c=S.camp,o=CM().obj,st=S.stats[0];
  if(o.k==='collect')return `تمر ${Math.min(st.food,o.food)}/${o.food} · ذهب ${Math.min(st.gold,o.gold)}/${o.gold} · ${BLDS[o.bld].n} ${hasDone(0,o.bld)?'✓':'✗'}`;
  if(o.k==='sink')return `أغرقت ${Math.min(st.sunk||0,o.n)} من ${o.n} سفن`;
  if(o.k==='keep')return 'اهدم قلعة العدو';
  if(o.k==='wonder'){const w=[...S.ents.values()].find(e=>e.k==='b'&&e.team===0&&e.type==='wonder');return !w?'ابنِ العجيبة':!w.done?`العجيبة تتبنى: ${Math.floor(w.prog*100)}٪`:`اصمد: باقي ${fmtTime(Math.max(0,w.wt-S.t))}`}
  if(o.k==='survive')return `اصمد: باقي ${fmtTime(Math.max(0,o.t-S.t))}`;
  if(o.k==='escort'){if(!c.esc)return `القافلة تطلع بعد ${fmtTime(Math.max(0,o.delay-S.t))}`;let n=0;for(const e of S.ents.values())if(e.type==='carv'&&e.team===0)n++;return `القافلة: ${n} بالطريق، ووصل ${c.arrived||0}`}
  if(o.k==='hero')return 'اهدم قلعة العدو، وخلّ البطل حي';
  return 'اهدم مباني القبيلتين كلها'}
function objGo(){if(S.sv){if(S.sv.at)centerOn(S.sv.at[0],S.sv.at[1]);return}const c=S.camp;if(!c){const w=wonderInfo();if(w)centerOn(w.x,w.y);return}const o=CM().obj;let p=null;
  if(o.k==='wonder'||o.k==='sink'){const w=[...S.ents.values()].find(e=>e.k==='b'&&e.team===0&&(e.type==='wonder'||e.type==='port'));if(w)p=[w.x,w.y]}
  if(o.k==='escort'){const e=[...S.ents.values()].find(e=>e.type==='carv'&&e.team===0);p=e?[e.x,e.y]:c.src?[(c.src[0]+.5)*TS,(c.src[1]+.5)*TS]:null}
  else if(o.k==='hero'){const h=heroOf(0);if(h){p=[h.x,h.y];selectOnly(h)}}
  if(p)centerOn(p[0],p[1]);else goKeep()}

// ================= replay (one frame a second, kept in memory) =================
let REC=null,RP=null,rpT=0;
function recStart(){REC={last:S.t,f:[],d:[],res:[],terr:terr.slice()};for(const e of S.ents.values())if(e.k==='r')REC.res.push([e.id,e.type,e.tx,e.ty,1e9]);recFrame()}
function recFrame(){if(!REC||REC.f.length>=3600)return;REC.last=S.t;let nu=0,nb=0;for(const e of S.ents.values()){if(e.k==='u')nu++;else if(e.k==='b')nb++}
  const u=new Int32Array(nu*7),b=new Int32Array(nb*6);let i=0,j=0;
  for(const e of S.ents.values()){if(e.k==='u'){u[i]=e.id;u[i+1]=UT.indexOf(e.type);u[i+2]=e.team;u[i+3]=e.x;u[i+4]=e.y;u[i+5]=e.ang*100;u[i+6]=e.lv||0;i+=7}
    else if(e.k==='b'){b[j]=e.id;b[j+1]=BT.indexOf(e.type);b[j+2]=e.team;b[j+3]=e.tx;b[j+4]=e.ty;b[j+5]=e.done?100:Math.min(99,e.prog*100);j+=6}}
  REC.f.push({t:S.t,u,b})}
function recGone(id){if(REC){const r=REC.res.find(a=>a[0]===id);if(r)r[4]=S.t}}
function rpBuild(){const F=REC.f,i0=Math.floor(RP.i),i1=Math.min(F.length-1,i0+1),k=RP.i-i0,A=F[i0],B=F[i1],t=A.t+(B.t-A.t)*k,m=new Map(),nx=new Map();
  for(let j=0;j<B.u.length;j+=7)nx.set(B.u[j],j);
  for(let j=0;j<A.u.length;j+=7){const id=A.u[j],jb=nx.get(id);let x=A.u[j+3],y=A.u[j+4],ang=A.u[j+5]/100,mv=false;
    if(jb!==undefined){const dx=B.u[jb+3]-x,dy=B.u[jb+4]-y;if(Math.abs(dx)+Math.abs(dy)>3){mv=true;ang=Math.atan2(dy,dx)}x+=dx*k;y+=dy*k}
    m.set(id,{k:'u',id,type:UT[A.u[j+1]],team:A.u[j+2],x,y,ang,mv,an:t*11+id,hp:1,mhp:1,st:'idle',carry:0,ct:'',atk:0,hit:0,buff:0,cd:1,lv:A.u[j+6],work:false})}
  for(let j=0;j<A.b.length;j+=6){const type=BT[A.b[j+1]],d=BLDS[type],tx=A.b[j+3],ty=A.b[j+4],p=A.b[j+5];m.set(A.b[j],{k:'b',id:A.b[j],type,team:A.b[j+2],tx,ty,w:d.w,h:d.h,x:(tx+d.w/2)*TS,y:(ty+d.h/2)*TS,hp:1,mhp:1,done:p>=100,prog:p/100,q:[],hit:0,sn:true})}
  for(const r of REC.res)if(r[4]>t){const w=r[1]==='gold'?2:1;m.set(r[0],{k:'r',id:r[0],type:r[1],team:-1,tx:r[2],ty:r[3],w,h:w,x:(r[2]+w/2)*TS,y:(r[3]+w/2)*TS,amt:1,mamt:1,hp:1,mhp:1})}
  S.ents=m;RP.t=t}
function rpEnter(){if(!REC||REC.f.length<3)return;RP={i:0,play:true,spd:4,live:S.ents,proj:S.proj,fs:Math.max(1,(REC.f[REC.f.length-1].t-REC.f[0].t)/(REC.f.length-1))};S.proj=[];FX.length=0;sel=new Set();placing=null;
  $('#game').classList.add('rp');el.rpBar.hidden=false;el.toasts.innerHTML='';el.obj.hidden=true;show(null);cam.z=ZMIN();centerOn(WW/2,WH/2);rpBuild();rpSync()}
function rpOff(){if(!RP)return;S.ents=RP.live;S.proj=RP.proj;RP=null;$('#game').classList.remove('rp');el.rpBar.hidden=true}
function rpSync(){if(!RP)return;const F=REC.f;el.rpPlay.innerHTML=RP.play?SVG_PAUSE:SVG_PLAY;el.rpPlay.setAttribute('aria-label',RP.play?'وقّف':'شغّل');el.rpSpd.textContent='×'+RP.spd;
  el.rpSeek.value=Math.round(RP.i/(F.length-1)*1000);el.rpTime.textContent=`${fmtTime(RP.t-F[0].t)} / ${fmtTime(F[F.length-1].t-F[0].t)}`}
function rpTick(rdt){const n=REC.f.length;if(RP.play){RP.i+=rdt*RP.spd/(RP.fs||1);if(RP.i>=n-1){RP.i=n-1;RP.play=false;rpT=0}}rpBuild();rpT-=rdt;if(rpT<=0){rpT=.15;rpSync()}}
function drawHeat(){const c=$('#heat'),wrap=$('#eHeat');if(!REC||REC.d.length<9){wrap.hidden=true;return}wrap.hidden=false;
  const g=c.getContext('2d'),s=c.width,k=s/WW;g.imageSmoothingEnabled=false;g.drawImage(miniBase,0,0,s,s);g.fillStyle='rgba(30,18,8,.5)';g.fillRect(0,0,s,s);g.imageSmoothingEnabled=true;
  g.globalCompositeOperation='lighter';for(let i=0;i<REC.d.length;i+=3){const x=REC.d[i]*k,y=REC.d[i+1]*k,r=(REC.d[i+2]>1?30:18)*s/440,gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,110,30,.32)');gr.addColorStop(1,'rgba(255,60,20,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r)}
  g.globalCompositeOperation='source-over';for(const t of S.teams){const p=baseOf(t);g.fillStyle=MINI_C[t];g.strokeStyle='#1b1009';g.lineWidth=2;g.fillRect(p[0]*TS*k,p[1]*TS*k,3*TS*k,3*TS*k);g.strokeRect(p[0]*TS*k,p[1]*TS*k,3*TS*k,3*TS*k)}}

// ================= buildings =================
function train(b,type){const tm=b.team;if(BLDS[b.type].research)return research(b,type);const ts=trainsOf(tm,b.type);if(!ts||!ts.includes(type)||!UNITS[type])return false;if(b.q.length>=5)return 'full';if(!reqOk(tm,type))return 'req';if(UNITS[type].naval&&portSea(b)<0)return 'sea';if(isHero(type)&&heroBusy(tm))return 'hero';const c=uc(tm,type);if(!afford(tm,c))return 'cost';pay(tm,c);b.q.push(type);return true}
function research(b,k){const tm=b.team,lv=S.up[tm][k];if(!UPG[k]||b.q.length)return 'full';if(lv>=2)return 'max';if(upBusy(tm,k))return 'busy';const c=UPG[k].cost[lv];if(!afford(tm,c))return 'cost';pay(tm,c);b.q.push(k);b.qt=0;return true}
function unqueue(b,i){const t=b.q[i];if(!t)return;b.q.splice(i,1);if(BLDS[b.type].research)pay(b.team,UPG[t].cost[S.up[b.team][t]],-1);else pay(b.team,uc(b.team,t),-1);if(i===0)b.qt=0}
function updBld(b,dt){
  if(b.hit>0)b.hit-=dt;if(!b.done)return;const d=BLDS[b.type];
  if(d.inc){b.it=(b.it||0)+dt;if(b.it>=10){b.it-=10;const inc=d.inc+(trOf(b.team)==='sahil'?4:0);S.res[b.team].gold+=inc;S.stats[b.team].gold+=inc;if(friendly(b.team)&&onScreen(b.x,b.y))addFx('coin',b.x,b.y-36,{v:inc})}}
  if(b.q.length){const it=b.q[0];
    if(d.research){b.qt+=dt;if(b.qt>=UPG[it].time[S.up[b.team][it]]){b.qt=0;b.q.shift();S.up[b.team][it]++;note(b.team,`خلصت الترقية: ${UPG[it].n} (${S.up[b.team][it]}/٢)`,'good',0,'done')}}
    else{const ud=UNITS[it],P=POP[b.team];
      if(P.u+ud.pop>P.c){if(!b.pw){b.pw=1;note(b.team,P.c>=200?'وصلت لأعلى عدد سكان':'السكان كاملين، ابنِ بيت شعر','bad')}}
      else{b.pw=0;b.qt+=dt;if(b.qt>=ud.time*(isHero(it)&&hlv(b.team)>=7?.7:1)){b.qt=0;b.q.shift();spawnUnit(b,it)}}}}
  if(d.atk){b.cd-=dt;let t=b.tid&&S.ents.get(b.tid);
    if(!t||t.hp<=0||rectD(b,t.x,t.y)>d.atk.rng){t=null;b.tid=0;b.scan-=dt;if(b.scan<=0){b.scan=.4;t=nearestEnemyUnit(b.team,b,d.atk.rng);if(t)b.tid=t.id}}
    if(t&&b.cd<=0){b.cd=d.atk.cd;const sx=b.x,sy=b.y-(b.type==='tower'?62:44);S.proj.push({k:'arrow',sx,sy,tx:t.x,ty:t.y,tid:t.id,t:0,dur:Math.max(.15,Math.hypot(t.x-sx,t.y-sy)/460),at:b.type,team:b.team,src:b.id})}}
}
function autoRes(b){let nf=0,ng=0;for(const e of S.ents.values())if(e.k==='u'&&e.team===b.team&&e.type==='worker'){const rt=e.st==='gather'||e.st==='ret'?e.rt:'';if(rt==='food')nf++;else if(rt==='gold')ng++}
  const want=nf<=ng*1.3?'food':'gold';return nearestRes(want,b.x,b.y,22*TS)||nearestRes(null,b.x,b.y,22*TS)}
function spawnUnit(b,type){
  const tg=b.rally?[b.rally.x,b.rally.y]:[WW/2,WH/2],nav=UNITS[type].naval,p=nav?spawnWater(b,tg[0],tg[1]):spawnTile(b,tg[0],tg[1]);if(!p){b.q.unshift(type);b.qt=-5;return}const u=mkUnit(type,b.team,p[0],p[1]);
  POP[b.team].u+=UNITS[type].pop;S.stats[b.team].trained++;
  if(type==='trader'){const r=setTrade(u,null);if(r!==true)note(b.team,'جمل التجارة يحتاج سوق ثاني يبعد عن هذا السوق، لك أو لحليفك','bad')}
  else if(b.rally){const r=b.rally.rid&&S.ents.get(b.rally.rid);
    if(type==='worker'&&r&&r.k==='r')setGather(u,r);else if(type==='worker'&&r&&r.k==='b'&&r.team===b.team&&!r.done)setBuild(u,r);else if(nav)moveGroup([u],b.rally.x,b.rally.y,true);else setMove(u,b.rally.x,b.rally.y,type!=='worker')}
  else if(type==='worker'&&HUM.includes(b.team)){const r=autoRes(b);if(r)setGather(u,r)}
  heroBoost(u);if(isHero(type))note(b.team,`${UNITS[type].n} جاهز! اختره واستخدم «${ABIL[type].n}» وقت الحاجة`,'good');
  if(b.team===ME){sfx(nav?'splash':'train');panelSig=''}
}
function canPlace(type,tx,ty,m,expl){const d=BLDS[type];for(let y=ty-m;y<ty+d.h+m;y++)for(let x=tx-m;x<tx+d.w+m;x++){if(!walk(x,y)||terr[idx(x,y)]===4||blk[idx(x,y)]===3)return false;if(expl&&!S.explored[idx(x,y)])return false}return true}
function computePop(){for(const p of POP){p.u=0;p.c=0}for(const e of S.ents.values()){if(e.team<0||e.team>=NEU)continue;if(e.k==='u'){POP[e.team].u+=UNITS[e.type].pop;if(e.cargo)POP[e.team].u+=cargoPop(e)}else if(e.k==='b'&&e.done&&BLDS[e.type].pop)POP[e.team].c+=BLDS[e.type].pop+(e.type==='house'&&trOf(e.team)==='waha'?2:0)}for(const p of POP)p.c=Math.min(200,p.c)}

// ================= projectiles =================
function updProj(dt){for(let i=S.proj.length-1;i>=0;i--){const p=S.proj[i];p.t+=dt/p.dur;const tg=S.ents.get(p.tid);if(p.k!=='stone'&&tg&&tg.k==='u'&&p.t>0){p.tx=tg.x;p.ty=tg.y}
  if(p.t<1)continue;S.proj.splice(i,1);const src=S.ents.get(p.src);
  if(p.k!=='stone'){if(tg&&tg.hp>0)damage(tg,(p.dmg||calcDmg(p.at,tg,p.team,p.bf,p.lv))*(tg.k==='u'&&inDit(tg)?.7:1),src)}
  else{addFx('dust',p.tx,p.ty);if(onScreen(p.tx,p.ty))sfx('boom');const hits=[];for(const e of S.ents.values()){if(!isEnemy(p.team,e.team))continue;const dd=e.k==='u'?Math.hypot(e.x-p.tx,e.y-p.ty)-UNITS[e.type].r:rectD(e,p.tx,p.ty);if(dd<=UNITS.cata.splash)hits.push([e,dd])}
    for(const[e,dd]of hits)damage(e,calcDmg('cata',e,p.team,p.bf,p.lv)*(dd<8?1:.6),src)}}}

// ================= fog =================
function sightOf(e){return e.k==='u'?UNITS[e.type].sight*envK():e.done?BLDS[e.type].sight*(LIGHT[e.type]?stormK():envK()):2.5*stormK()}
function visFor(fr,out){out.fill(0);
  for(const e of S.ents.values()){if(!fr(e.team))continue;const r=sightOf(e),cx=e.x/TS,cy=e.y/TS,r2=r*r;
    for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(MH-1,Math.floor(cy+r));y++){const dy=y+.5-cy,sp=Math.sqrt(Math.max(0,r2-dy*dy)),x0=Math.max(0,Math.floor(cx-sp)),x1=Math.min(MW-1,Math.floor(cx+sp));for(let x=x0;x<=x1;x++)out[y*MW+x]=1}}}
function computeVis(){
  visFor(friendly,vis);
  const ex=S.explored;for(let i=0;i<vis.length;i++)if(vis[i])ex[i]=1;
  fvis.fill(0);for(const e of S.ents.values()){if(!friendly(e.team))continue;const r=sightOf(e)*FR,cx=e.x/TS*FR,cy=e.y/TS*FR,r2=r*r;
    for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(FH-1,Math.floor(cy+r));y++){const dy=y+.5-cy,sp=Math.sqrt(Math.max(0,r2-dy*dy)),x0=Math.max(0,Math.floor(cx-sp)),x1=Math.min(FW-1,Math.floor(cx+sp));for(let x=x0;x<=x1;x++){fvis[y*FW+x]=1;fexp[y*FW+x]=1}}}
  for(let i=0;i<fA.length;i++)fA[i]=fvis[i]?0:fexp[i]?115:248;
  for(const e of S.ents.values())if(e.k==='b'&&!e.sn&&!friendly(e.team)){for(let y=e.ty;y<e.ty+e.h&&!e.sn;y++)for(let x=e.tx;x<e.tx+e.w;x++)if(vis[idx(x,y)]){e.sn=true;break}}
  const d=fogImg.data;
  for(let y=0;y<FH;y++){const r=y*FW;for(let x=0;x<FW;x++){let a=0;for(let i=-2;i<=2;i++)a+=fA[r+clamp(x+i,0,FW-1)];fB[r+x]=a}}
  for(let y=0;y<FH;y++)for(let x=0;x<FW;x++){let a=0;for(let j=-2;j<=2;j++)a+=fB[clamp(y+j,0,FH-1)*FW+x];const o=(y*FW+x)*4;d[o]=30;d[o+1]=19;d[o+2]=9;d[o+3]=a/25}
  fogX.putImageData(fogImg,0,0);
}

// ================= AI =================
function aiNew(tm){const D=aiD();return{team:tm,nt:1.5+tm*.25,wave:0,next:D.first,size:D.wave,tgt:-1,passive:false}}
function findSpot(type,cx,cy,r0,r1,toward){
  for(let r=r0;r<=r1;r++){const c=[];for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++){if(Math.max(Math.abs(x-cx),Math.abs(y-cy))!==r)continue;if(canPlace(type,x,y,1,false))c.push([x,y])}
    if(c.length){if(toward)c.sort((a,b)=>Math.hypot(a[0]-toward[0],a[1]-toward[1])-Math.hypot(b[0]-toward[0],b[1]-toward[1]));return toward?c[0]:c[(Math.random()*c.length)|0]}}return null}
function aiBuild(tm,type,home,workers,near){
  const d=BLDS[type],cost=bc(tm,type);if(!afford(tm,cost))return false;
  const c=near||[home.tx+1,home.ty+1],ek=nearestFoeBld(tm,home.x,home.y);
  const spot=findSpot(type,c[0],c[1],near?2:type==='tower'?3:4,near?7:type==='wonder'?20:16,type==='tower'&&ek?[ek.tx,ek.ty]:null);if(!spot)return false;
  pay(tm,cost);const b=mkBld(type,tm,spot[0],spot[1],false);
  const ws=workers.filter(w=>w.st!=='build').sort((a,b2)=>((a.x-b.x)**2+(a.y-b.y)**2)-((b2.x-b.x)**2+(b2.y-b.y)**2));
  ws.slice(0,type==='wonder'?Math.min(6,workers.length>>1):d.w>2&&workers.length>8?2:1).forEach(w=>setBuild(w,b));return true;
}
function alive(t){for(const e of S.ents.values())if(e.k==='b'&&e.team===t&&!BLDS[e.type].wall&&!BLDS[e.type].soft)return true;return false}
function aiSmart(ai,tm,army,home){
  for(const u of army)if(u.st==='atk'&&u.hp<u.mhp*.28&&!isHero(u.type)&&Math.hypot(u.x-home.x,u.y-home.y)>14*TS)setMove(u,home.x+(Math.random()-.5)*90,home.y+(Math.random()-.5)*90,false);
  if(S.t>300&&S.t>=(ai.raid||0)){ai.raid=S.t+70+Math.random()*30;const fast=army.filter(u=>(u.type==='rider'||u.type==='camel'||u.type==='camelA')&&u.st==='idle').slice(0,4);
    if(fast.length>=2){let best=null,bs=-1;for(const e of S.ents.values()){if(e.k!=='u'||e.type!=='worker'||!isEnemy(tm,e.team)||(e.st!=='gather'&&e.st!=='ret'))continue;let sd=1e9;for(const b of S.ents.values())if(b.k==='b'&&b.team===e.team&&BLDS[b.type].atk&&b.done)sd=Math.min(sd,Math.hypot(b.x-e.x,b.y-e.y));if(sd>bs){bs=sd;best=e}}
      if(best&&bs>6*TS)fast.forEach(u=>{setAttack(u,best);u.am=true})}}}
function aiNavy(tm,ships){for(const s of ships){if(s.st!=='idle'||!s.dmg&&!UNITS[s.type].dmg)continue;const c=compAt(s.x,s.y);let best=null,bd=1e18;
  for(const e of S.ents.values()){if(e.team<0||e.team>=NEU||!isEnemy(tm,e.team))continue;let ok=false;if(e.k==='u')ok=e.nav&&compAt(e.x,e.y)===c;else if(e.k==='b'&&(e.type==='port'||e.type==='tower'||Math.random()<.3)){for(const[x,y]of ringTiles(e,2))if(inMap(x,y)&&wcomp[idx(x,y)]===c){ok=true;break}}
    if(!ok)continue;const d=(e.x-s.x)**2+(e.y-s.y)**2;if(d<bd){bd=d;best=e}}if(best)setAttack(s,best)}}
function aiThink(ai){
  const tm=ai.team,D=aiD(),C0=S.camp&&CM(),units=[],blds=[];
  for(const e of S.ents.values())if(e.team===tm)(e.k==='u'?units:blds).push(e);
  if(!blds.length)return;
  const home=blds.find(b=>b.type==='keep'&&b.done)||blds.find(b=>b.type==='keep')||blds[0];
  const workers=units.filter(u=>u.type==='worker'),army=units.filter(u=>u.type!=='worker'&&u.type!=='trader'&&!u.nav&&u.st!=='board'),navy=units.filter(u=>u.nav);
  const cnt=t=>blds.filter(b=>b.type===t).length,has=t=>blds.some(b=>b.type===t&&b.done),pending=t=>blds.some(b=>b.type===t&&!b.done);
  let nf=0,ng=0;for(const w of workers){const rt=w.st==='gather'||w.st==='ret'?w.rt:'';if(rt==='food')nf++;else if(rt==='gold')ng++}
  const RS=S.res[tm],want0=()=>RS.gold-RS.food>200?'food':RS.food-RS.gold>300?'gold':nf<=ng*1.5?'food':'gold';
  if(RS.gold-RS.food>400&&ng>2){const w=workers.find(x=>x.st==='gather'&&x.rt==='gold'&&!x.carry);const r=w&&nearestRes('food',home.x,home.y,40*TS);if(r){setGather(w,r);ng--;nf++}}
  for(const w of workers){if(w.st!=='idle')continue;const want=want0();const r=nearestRes(want,home.x,home.y,40*TS)||nearestRes(null,home.x,home.y,40*TS);if(r){setGather(w,r);if(r.type==='food')nf++;else ng++}}
  for(const b of blds)if(!b.done&&!workers.some(w=>w.st==='build'&&w.bid===b.id)){const w=workers.filter(x=>x.st!=='build').sort((a,c)=>((a.x-b.x)**2+(a.y-b.y)**2)-((c.x-b.x)**2+(c.y-b.y)**2))[0];if(w)setBuild(w,b)}
  const kp=blds.find(b=>b.type==='keep'&&b.done),P=POP[tm];
  if(kp&&workers.length+kp.q.filter(q=>q==='worker').length<D.workers&&kp.q.length<2&&P.u<P.c)train(kp,'worker');
  if(ai.passive)return;
  if(!cnt('keep')&&workers.length)aiBuild(tm,'keep',home,workers);
  else if(P.c<200&&P.c-P.u<=4&&!pending('house'))aiBuild(tm,'house',home,workers);
  else if(!cnt('barracks')&&workers.length>=6)aiBuild(tm,'barracks',home,workers);
  else if(has('barracks')&&!cnt('stable')&&S.t>150)aiBuild(tm,'stable',home,workers);
  else if(has('barracks')&&cnt('tower')<D.towers&&S.t>220)aiBuild(tm,'tower',home,workers);
  else if(has('barracks')&&!cnt('smithy')&&S.t>280)aiBuild(tm,'smithy',home,workers);
  else if(!ai.np&&has('barracks')&&!cnt('port')&&S.t>260){if(aiPort(tm,home,workers)==='none')ai.np=1}
  else if(has('stable')&&!cnt('workshop')&&S.t>420)aiBuild(tm,'workshop',home,workers);
  else if(S.diff!=='easy'&&has('barracks')&&cnt('barracks')<2&&S.t>480)aiBuild(tm,'barracks',home,workers);
  else if(ai.ww&&!cnt('wonder')&&has('smithy')&&afford(tm,BLDS.wonder.cost))aiBuild(tm,'wonder',home,workers);
  else if(S.diff!=='easy'&&has('smithy')&&!cnt('market')&&S.t>520)aiBuild(tm,'market',home,workers);
  else if(!pending('store')&&cnt('store')<3){const g=workers.find(w=>w.st==='gather'&&S.ents.get(w.rid));if(g){const r=S.ents.get(g.rid),dp=nearestDrop(tm,r.x,r.y);if(!dp||rectD(dp,r.x,r.y)>13*TS)aiBuild(tm,'store',home,workers,[r.tx,r.ty])}}
  aiTrade(tm,blds,RS);aiAid(ai,RS);aiTraders(tm,units,blds,RS);
  let rsv=null;const sm=blds.find(b=>b.type==='smithy'&&b.done&&!b.q.length);
  if(sm&&S.t>300){const ord=workers.length>10?['gather','melee','armor','ranged']:['melee','armor','gather','ranged'];const k=ord.find(k=>S.up[tm][k]<D.up&&!upBusy(tm,k));if(k&&research(sm,k)==='cost'&&army.length>=4)rsv=UPG[k].cost[S.up[tm][k]]}
  if(!ai.hk)ai.hk=['hero','heroA','heroM'][(Math.random()*3)|0];
  if(kp&&S.diff!=='easy'&&has('barracks')&&S.t>360&&!heroBusy(tm)&&!rsv&&kp.q.length<2&&train(kp,ai.hk)==='cost'&&army.length>=6)rsv=uc(tm,ai.hk);
  if(!ai.ww&&!S.camp&&S.diff!=='easy'&&S.t>900&&!ai.wq){ai.wq=1;ai.ww=Math.random()<(D.smart?.6:S.diff==='hard'?.45:.3)?1:0}
  if(ai.ww&&!cnt('wonder')&&has('smithy')&&!rsv&&army.length>=8)rsv=BLDS.wonder.cost;
  const pc={spear:0,archer:0,rider:0,camel:0,cata:0,hero:0,camelA:0,javelin:0,slinger:0,shield:0,heroA:0,heroM:0};for(const e of S.ents.values())if(e.k==='u'&&isEnemy(tm,e.team)&&e.team<NEU&&pc[e.type]!==undefined)pc[e.type]++;
  const cav=pc.rider+pc.camel+pc.camelA,rng=pc.archer+pc.slinger+pc.javelin+pc.camelA+pc.heroA;
  const wts={spear:1+cav*1.5+pc.cata,archer:1+(pc.spear+pc.shield*.3)*1.3+pc.hero*.5,rider:1+rng*1.5+pc.cata*2,camel:.6+pc.rider*1.6,cata:.8+pc.shield*.4,camelA:1+pc.spear*1.4,javelin:1+cav*1.6,slinger:1+rng*1.3,shield:1+rng*1.2,healer:S.diff==='easy'||army.length<5?0:army.filter(u=>u.type==='healer').length*7<army.length?1.3:.04};
  const reserve=P.c-P.u<=4&&!pending('house')?70:0,nShip=navy.filter(u=>u.type==='warship').length,navyCap=(C0&&C0.ai&&C0.ai.navy)||D.navy||0;
  for(const b of blds){const d=BLDS[b.type];if(!b.done||!d.trains||b.type==='keep'||b.type==='market'||b.q.length>=2)continue;
    let ts=trainsOf(tm,b.type),pick;
    if(b.type==='port'){if(nShip+b.q.length>=navyCap||S.t<(C0&&C0.ai&&C0.ai.navy?45:380)||portSea(b)<0)continue;pick='warship'}
    else{let tot=0;for(const t of ts)tot+=wts[t]||1;let r=Math.random()*tot;pick=ts[0];for(const t of ts){r-=wts[t]||1;if(r<=0){pick=t;break}}}
    const c=uc(tm,pick);if(RS.food-reserve-(rsv?rsv.food||0:0)>=(c.food||0)&&RS.gold-(rsv?rsv.gold||0:0)>=(c.gold||0))train(b,pick)}
  const hero=army.find(u=>isHero(u.type));if(hero&&hero.cry<=S.t){if(hero.type==='heroM'){if(S.t>400)useAbil(hero)}else if(hero.st==='atk'){const t=S.ents.get(hero.tid);if(t&&t.k==='u'&&Math.hypot(t.x-hero.x,t.y-hero.y)<(hero.type==='heroA'?6:4)*TS)useAbil(hero)}}
  if(navy.length)aiNavy(tm,navy);
  let threat=null,td=1e18;for(const e of S.ents.values()){if(e.k!=='u'||!isEnemy(tm,e.team)||e.team===NEU)continue;for(const b of blds){const d=Math.hypot(e.x-b.x,e.y-b.y);if(d<12*TS&&d<td){td=d;threat=e}}}
  if(threat){if(ai.ord&&!ai.ord.sent){note(ai.ord.to,`${teamName(tm)}: قاعدتي تنهجم الحين! بجي بعد ما أصدّهم`,'ping',0,'ping');ai.ord=null}for(const u of army)if(u.st!=='atk'&&!(threat.nav&&!UNITS[u.type].rng)&&Math.hypot(u.x-home.x,u.y-home.y)<30*TS)setAttack(u,threat);return}
  if(aiOrder(ai,army))return;
  let ew=null;for(const e of S.ents.values())if(e.k==='b'&&e.type==='wonder'&&e.wt&&isEnemy(tm,e.team)){ew=e;break}
  if(ew){ai.tgt=ew.team;ai.tgtB=ew.id;if(army.length>=3&&S.t>=(ai.wv||0)){ai.wv=S.t+20;moveGroup(army.filter(u=>u.st!=='atk'),ew.x,ew.y,true)}return}
  if(D.smart)aiSmart(ai,tm,army,home);
  if(S.camp&&S.camp.esc&&isEnemy(tm,0)){const cv=[...S.ents.values()].find(e=>e.type==='carv'&&e.team===0);if(cv){for(const u of army)if(u.type!=='cata'&&u.tid!==cv.id&&(u.st==='idle'||u.st==='amove'||Math.hypot(u.x-cv.x,u.y-cv.y)<10*TS))setAttack(u,cv);return}}
  if((stormI()>.5||nightI()>.8)&&army.length>=ai.size*.6&&ai.next>S.t+5)ai.next=S.t;
  if(!S.ents.has(ai.tgtB||0)||!alive(ai.tgt)){const foes=S.teams.filter(t=>isEnemy(tm,t)&&alive(t));if(foes.length){let best=-1,bd=1e18;for(const t of foes){const b=nearestBld(t,home.x,home.y),d=b?Math.hypot(b.x-home.x,b.y-home.y)*(HUM.includes(t)?.9:1)*(.85+Math.random()*.3):1e18;if(d<bd){bd=d;best=t}}ai.tgt=best}}
  if(S.t>=ai.next&&(army.length>=ai.size||(S.t>ai.next+150&&army.length>=3))){const tg=nearestFoeBld(tm,home.x,home.y,ai.tgt)||nearestFoeBld(tm,home.x,home.y);if(tg){ai.tgtB=tg.id;const go=army.filter(u=>u.st!=='atk');
    if(D.smart&&go.length>=10){const alt=[...S.ents.values()].filter(e=>e.k==='b'&&e.team===tg.team&&e.id!==tg.id).sort((a,b)=>Math.hypot(b.x-tg.x,b.y-tg.y)-Math.hypot(a.x-tg.x,a.y-tg.y))[0];
      if(alt){const fl=go.filter(u=>u.type==='rider'||u.type==='camel'||u.type==='camelA'||u.type==='archer').slice(0,Math.floor(go.length*.35)),main=go.filter(u=>!fl.includes(u));moveGroup(main,tg.x,tg.y,true);moveGroup(fl,alt.x,alt.y,true)}else moveGroup(go,tg.x,tg.y,true)}
    else moveGroup(go,tg.x,tg.y,true);
    if(HUM.includes(tg.team))note(tg.team,'طبول الحرب! جيش العدو جاي','bad',[tg.x,tg.y],'drum');
    ai.wave++;ai.size=Math.min(36,D.wave+ai.wave*D.grow);ai.next=S.t+D.every}}
  const cv0=[...S.ents.values()].find(e=>e.type==='carv'&&Math.hypot(e.x-home.x,e.y-home.y)<22*TS);
  if(cv0){army.filter(u=>u.st==='idle'&&u.type!=='cata').slice(0,4).forEach(u=>setAttack(u,cv0))}
  for(const u of army)if(u.st==='idle'&&Math.hypot(u.x-home.x,u.y-home.y)>18*TS){const tg=nearestFoeBld(tm,u.x,u.y);if(tg)setMove(u,tg.x,tg.y,true)}
}

// ================= wadi floods =================
let WADI=[];
function wadiList(){WADI=[];for(let i=0;i<terr.length;i++)if(terr[i]===4)WADI.push(i)}
function floodGrow(n,spawn){const R=mulberry(((S.seed|0)^0x3c6ef372)+n*7919),rots=S.sym===4?[0,1,2,3]:[0,2],grown=[];
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){if(terr[idx(x,y)]!==0)continue;let near=0;for(let j=-2;j<=2&&!near;j++)for(let i=-2;i<=2;i++)if(inMap(x+i,y+j)&&terr[idx(x+i,y+j)]===4){near=1;break}
    if(near&&R()<.13)for(const r of rots){const p=rotP(x,y,1,r);if(inMap(p[0],p[1])&&terr[idx(p[0],p[1])]===0){terr[idx(p[0],p[1])]=3;if(r===0)grown.push([x,y])}}}
  if(!spawn)return 0;let made=0;
  for(const[x,y]of grown)if(R()<.22)for(const r of rots){const p=rotP(x,y,1,r);if(!walk(p[0],p[1]))continue;const cx=(p[0]+.5)*TS,cy=(p[1]+.5)*TS;let busy=false;for(const e of S.ents.values())if(e.k==='u'&&Math.abs(e.x-cx)<TS&&Math.abs(e.y-cy)<TS){busy=true;break}if(!busy){mkRes('food',p[0],p[1],150);made++}}
  return made}
function floodTick(){const f=S.fl;if(!f)return;
  if(!f.on&&!f.w&&S.t>=f.next-10){f.w=1;noteAll('سيل جاي بالوادي! ابعد جيشك وعمّالك عن الوادي','bad',0,'flood')}
  if(!f.on&&S.t>=f.next){f.on=1;f.until=S.t+35;for(const i of WADI)if(blk[i]===0)blk[i]=1;
    for(const u of S.ents.values())if(u.k==='u'&&!u.nav&&UNITS[u.type].cls!=='ani'){const t=terr[idx(clamp(tl(u.x),0,MW-1),clamp(tl(u.y),0,MH-1))];if(t===4){damage(u,Math.min(u.hp-1,30),null);u.path=null;u.needPath=true}}
    for(const u of S.ents.values())if(u.k==='u'&&u.path)u.needPath=true}
  if(f.on&&S.t>=f.until){f.on=0;f.w=0;f.n++;for(const i of WADI)if(blk[i]===1)blk[i]=0;const made=floodGrow(f.n,true);f.next=S.t+(seaI()===3?110:240)+Math.random()*60;prepTerrain(true);prepMini();
    noteAll(made?'السيل راح، وطلع عشب ونخل جديد حول الوادي':'السيل راح، والوادي رجع ينمشي فيه','good')}}
function floodI(){const f=S&&S.fl;if(!f||!f.on||RP)return 0;const a=Math.min(1,(S.t-(f.until-35))/3),b=Math.min(1,(f.until-S.t)/4);return Math.max(0,Math.min(a,b))}
function drawFlood(T){const k=floodI();if(!k||!WADI.length)return;const x0=Math.max(0,tl(cam.x)-1),y0=Math.max(0,tl(cam.y)-1),x1=Math.min(MW-1,tl(cam.x+W/cam.z)+1),y1=Math.min(MH-1,tl(cam.y+H/cam.z)+1);
  const vis=[];for(const i of WADI){const x=i%MW,y=(i/MW)|0;if(x>=x0&&x<=x1&&y>=y0&&y<=y1)vis.push([(x+.5)*TS,(y+.5)*TS,x,y])}
  const blob=(r,col,a)=>{ctx.globalAlpha=a*k;ctx.fillStyle=col;ctx.beginPath();for(const[cx,cy]of vis){ctx.moveTo(cx+r,cy);ctx.arc(cx,cy,r,0,PI2)}ctx.fill()};
  blob(24,'#6e5234',.9);blob(18,'#8c6b44',.95);
  ctx.globalAlpha=.6*k;ctx.strokeStyle='#d8bb8c';ctx.lineWidth=1.6;ctx.lineCap='round';ctx.beginPath();for(const[cx,cy,x,y]of vis){const o=((T*26+x*11+y*17)%28)-14;ctx.moveTo(cx+o-5,cy+((x*5+y*3)%3-1)*7);ctx.quadraticCurveTo(cx+o,cy+((x*5+y*3)%3-1)*7-2.5,cx+o+5,cy+((x*5+y*3)%3-1)*7)}ctx.stroke();
  ctx.globalAlpha=1}

// ================= survival =================
function landFrom(x0,y0){const o=new Uint8Array(MW*MH),q=[idx(x0,y0)];o[q[0]]=1;while(q.length){const c=q.pop(),cx=c%MW,cy=(c/MW)|0;for(let k=0;k<4;k++){const nx=cx+DX[k],ny=cy+DY[k];if(!inMap(nx,ny))continue;const n=idx(nx,ny),t=terr[n];if(o[n]||t===1||t===2)continue;o[n]=1;q.push(n)}}return o}
function survWave(n){const D=SVD[S.diff]||SVD.normal,R=Math.random,bs=[...S.ents.values()].filter(e=>e.k==='b'&&e.team===0),k=bs.find(e=>e.type==='keep')||bs[0];if(!k)return;
  const land=landFrom(clamp(tl(k.x),0,MW-1),clamp(k.ty+k.h,0,MH-1));let sp=null;
  for(let i=0;i<80&&!sp;i++){const s=(R()*4)|0,q=2+Math.floor(R()*(MW-4)),x=s===0?1:s===1?MW-2:q,y=s===2?1:s===3?MH-2:q;if(walk(x,y)&&land[idx(x,y)]&&Math.hypot(x-tl(k.x),y-tl(k.y))>24)sp=[x,y]}
  if(!sp)return;const pool=['spear','archer'];if(n>=3)pool.push('rider');if(n>=4)pool.push('slinger');if(n>=5)pool.push('camel','shield');if(n>=6)pool.push('javelin');
  const up=S.up[1];up.melee=Math.min(2,n/4|0);up.ranged=Math.min(2,n/4|0);up.armor=Math.min(2,n/5|0);
  const list=[];for(let i=0,c=Math.min(60,Math.round((3+n*1.7)*D.k));i<c;i++)list.push(pool[(R()*pool.length)|0]);if(n>=7)for(let i=0;i<Math.min(3,(n-5)/2|0);i++)list.push('cata');if(n%5===0)list.push('hero');if(n>=4&&n%2===0)list.push('healer');
  const us=[];for(const t of list){const p=nearWalk(sp[0]+((R()*5)|0)-2,sp[1]+((R()*5)|0)-2,4)||sp;const u=mkUnit(t,1,(p[0]+.5)*TS,(p[1]+.5)*TS);if(t==='hero')u.hp=u.mhp=Math.round(u.mhp*1.3);us.push(u)}
  moveGroup(us,k.x,k.y,true);S.sv.at=[(sp[0]+.5)*TS,(sp[1]+.5)*TS];
  note(0,n%5===0?`الموجة ${arN(n)} وصلت، ومعها بطل العدو!`:`الموجة ${arN(n)} وصلت!`,'bad',S.sv.at,'drum')}
function survTick(dt){const v=S.sv,D=SVD[S.diff]||SVD.normal;if(S.over)return;
  if(!v.w&&S.t>=v.next-15){v.w=1;note(0,`الموجة ${arN(v.n+1)} جاية بعد ١٥ ثانية!`,'bad',0,'alert')}
  if(S.t>=v.next){v.n++;v.w=0;v.next=S.t+D.every;survWave(v.n);if(v.n>1&&ME===0)dqAdd('surv',v.n-1,true)}
  if(S.t>=900&&ME===0&&ROLE==='solo')ach('surv');
  v.rt=(v.rt||0)-dt;if(v.rt<=0){v.rt=3;for(const u of S.ents.values())if(u.k==='u'&&u.team===1&&u.st==='idle'){const b=nearestFoeBld(1,u.x,u.y);if(b)setMove(u,b.x,b.y,true)}}}
function startSurv(){rpOff();leaveNet();newGame({diff:prefs.diff,mode:'surv',map:prefs.map,theme:prefs.theme,tribes:[prefs.tribe]});begin();toast(`ابنِ دفاعاتك بسرعة! أول موجة بعد ${fmtTime(S.sv.next)}`,'bad')}
const svBoard=()=>`rimal-surv-${S.diff}-hi`;
function boardHtmlHi(d){if(!d||!d.top||!d.top.length)return '<li class="muted">ما فيه أحد بالجدول للحين. كن أول واحد!</li>';
  let h=d.top.map(x=>`<li class="${x.me?'me':''}">${esc(x.name)}<b>${fmtTime(x.v)}</b></li>`).join('');if(d.me&&!d.top.some(x=>x.me))h+=`<li class="me muted">أنت بالمركز ${d.me.rank}<b>${fmtTime(d.me.v)}</b></li>`;return h}
function survEnd(){const t=Math.round(S.t),sv=prefs.sv||(prefs.sv={}),best=sv[S.diff]||0,nb=t>best;if(nb){sv[S.diff]=t;store.set(PREF,prefs)}S.svNew=nb;S.svBest=Math.max(t,best);
  const ed=$('#eDaily');ed.hidden=false;ed.innerHTML=`جدول الصمود على «${DIFF[S.diff].n}»${prefs.name?'':'. اكتب اسمك بشاشة «تحدي اليوم» أو «العب أونلاين» عشان يطلع اسمك بالجدول.'}<ol class="board" id="eBoard"><li class="muted">نرسل نتيجتك…</li></ol>`;
  const eb=$('#eBoard'),fail=()=>{eb.innerHTML='<li class="muted">ما قدرنا نوصل لجدول النتائج، بس نتيجتك انحفظت عندك.</li>'};
  if(!prefs.name||t<10){api(`/api/scores/${svBoard()}?p=${encodeURIComponent(pid())}`).then(d=>{eb.innerHTML=boardHtmlHi(d)}).catch(fail);return}
  api(`/api/scores/${svBoard()}`,{p:pid(),name:prefs.name,v:t}).then(d=>{eb.innerHTML=boardHtmlHi(d)}).catch(fail)}
function survUI(){const b=(prefs.sv||{})[prefs.diff];$('#sDesc').textContent=`موجات أعداء ما تخلص، وكل موجة أقوى من اللي قبلها. على «${DIFF[prefs.diff].n}»${b?` · أفضل نتيجة لك: ${fmtTime(b)}`:''}`}

// ================= daily tasks =================
let dqSeen={};
function dqToday(){const d=dayKey();if(!prefs.dq||prefs.dq.day!==d){const R=mulberry(hashStr('dq-'+d)),pool=DQ.map(x=>x[0]),ids=[];while(ids.length<3)ids.push(pool.splice((R()*pool.length)|0,1)[0]);prefs.dq={day:d,ids,p:{},done:{},stars:(prefs.dq&&prefs.dq.stars)||0};store.set(PREF,prefs)}return prefs.dq}
function dqAdd(id,v,set){if(!S||S.tut||RP||ED)return;const q=dqToday();if(!q.ids.includes(id)||q.done[id])return;const old=q.p[id]||0;q.p[id]=set?Math.max(old,v):old+v;if(q.p[id]===old)return;const D=DQ.find(x=>x[0]===id);
  if(q.p[id]>=D[2]){q.done[id]=1;q.stars++;AS.dq=(AS.dq||0)+1;store.set('rimal-ach',AS);if(AS.dq>=10)ach('tasks');toast(`خلّصت مهمة اليوم: ${D[1]} ★`,'ach');sfx('fanfare')}store.set(PREF,prefs)}
function dqTick(){if(!S||S.tut||RP||ED||!S.stats[ME])return;const q=dqToday(),st=S.stats[ME];for(const id of q.ids){const D=DQ.find(x=>x[0]===id);if(!D[3])continue;const v=st[D[3]]||0,d=v-(dqSeen[id]||0);if(d>=1){dqSeen[id]=v;dqAdd(id,Math.floor(d))}}}
function dqUI(){const q=dqToday();$('#dqStars').textContent=`★ ${arN(q.stars)}`;$('#dqList').innerHTML=q.ids.map(id=>{const D=DQ.find(x=>x[0]===id),p=Math.min(D[2],Math.floor(q.p[id]||0)),ok=!!q.done[id];
  return `<li class="${ok?'ok':''}"><span>${D[1]}</span><small>${ok?'تم ✓':`${arN(p)}/${arN(D[2])}`}</small><span class="pb"><i style="width:${p/D[2]*100}%"></i></span></li>`}).join('')}

// ================= battle charts =================
function chSample(){if(!S.ch)S.ch={t:[],a:{},w:{},g:{}};const c=S.ch;if(c.t.length>=480)return;c.t.push(Math.round(S.t));
  for(const tm of S.teams){let a=0,w=0;for(const e of S.ents.values())if(e.k==='u'&&e.team===tm){if(e.type==='worker'||e.type==='trader')w++;else if(e.type!=='carv')a++}const st=S.stats[tm]||{};(c.a[tm]=c.a[tm]||[]).push(a);(c.w[tm]=c.w[tm]||[]).push(w);(c.g[tm]=c.g[tm]||[]).push(Math.round((st.food||0)+(st.gold||0)))}}
let chKind='a';
const CHN={a:'حجم الجيش',w:'عدد العمّال',g:'اللي جمعوه من تمر وذهب'};
function chartUI(){const box=$('#eChart'),c=S&&S.ch;box.hidden=!c||c.t.length<3||!!S.tut;if(box.hidden)return;chartDraw()}
function chTeams(){return S.teams.filter(t=>S.ch[chKind][t]&&!(S.sv&&t===1&&chKind!=='a'))}
function chName(t){return S.sv&&t===1?'الموجات':t===ME?'أنت':teamName(t)}
function niceStep(v){if(v<=1)return 1;const p=Math.pow(10,Math.floor(Math.log10(v))),m=v/p;return(m<=1?1:m<=2?2:m<=5?5:10)*p}
const DASH=['','7 4','2 4','9 4 2 4'];
const dashBg=(c,j)=>j===1?`repeating-linear-gradient(90deg,${c} 0 6px,transparent 6px 9px)`:j===2?`repeating-linear-gradient(90deg,${c} 0 2.5px,transparent 2.5px 5px)`:j===3?`repeating-linear-gradient(90deg,${c} 0 7px,transparent 7px 9px,${c} 9px 11px,transparent 11px 13px)`:c;
function chartDraw(){const c=S.ch,ts=chTeams(),svg=$('#chSvg'),NS='http://www.w3.org/2000/svg',W0=400,H0=210,L=36,Rr=74,T0=12,B=26,pw=W0-L-Rr,ph=H0-T0-B;
  const ser=ts.map(t=>c[chKind][t]),n=c.t.length,raw=Math.max(1,...ser.flat()),stp=niceStep(raw/4),nT=Math.max(1,Math.ceil(raw/stp)),max=stp*nT,X=i=>L+(n<2?0:i/(n-1))*pw,Y=v=>T0+ph-v/max*ph,mk=(tag,at)=>{const e=document.createElementNS(NS,tag);for(const k in at)e.setAttribute(k,at[k]);return e};
  svg.replaceChildren();svg.setAttribute('viewBox',`0 0 ${W0} ${H0}`);const fmt=v=>v>=10000?Math.round(v/1000)+'K':String(v);
  for(let k=0;k<=nT;k++){const v=stp*k,y=Y(v);svg.append(mk('line',{x1:L,x2:L+pw,y1:y,y2:y,stroke:'rgba(251,241,222,.13)','stroke-width':1}));const tx=mk('text',{x:L-6,y:y+4,'text-anchor':'end',class:'ax'});tx.textContent=fmt(Math.round(v));svg.append(tx)}
  const tEnd=c.t[n-1],step=tEnd>1800?600:tEnd>720?300:tEnd>300?120:60;for(let s=0;s<=tEnd;s+=step){const x=L+(tEnd?s/tEnd:0)*pw,tx=mk('text',{x,y:H0-8,'text-anchor':s===0?'start':'middle',class:'ax'});tx.textContent=fmtTime(s);svg.append(tx)}
  const ends=[];ts.forEach((t,j)=>{const d=ser[j].map((v,i)=>`${i?'L':'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('');svg.append(mk('path',{d,fill:'none',stroke:CH_C[t],'stroke-dasharray':DASH[j]||'none','stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'}));ends.push({t,y:Y(ser[j][n-1]),v:ser[j][n-1]})});
  for(const e of ends)svg.append(mk('circle',{cx:X(n-1),cy:e.y,r:4,fill:CH_C[e.t],stroke:'#3d2412','stroke-width':2}));
  ends.sort((a,b)=>a.y-b.y);for(let i=1;i<ends.length;i++)if(ends[i].y-ends[i-1].ly<13)ends[i].ly=ends[i-1].ly+13;else ends[i].ly=ends[i].y;if(ends[0])ends[0].ly=ends[0].ly??ends[0].y;
  for(const e of ends){const tx=mk('text',{x:X(n-1)+9,y:(e.ly??e.y)+4,class:'lb'});tx.textContent=chName(e.t).replace(/^الفريق /,'').slice(0,11);svg.append(tx)}
  const cross=mk('line',{x1:0,x2:0,y1:T0,y2:T0+ph,stroke:'rgba(251,241,222,.55)','stroke-width':1,visibility:'hidden'}),hit=mk('rect',{x:L,y:T0,width:pw,height:ph,fill:'transparent',tabindex:0});svg.append(cross,hit);
  const tip=$('#chTip'),show=i=>{const x=X(i);cross.setAttribute('x1',x);cross.setAttribute('x2',x);cross.setAttribute('visibility','visible');tip.replaceChildren();const hd=document.createElement('div');hd.className='th';hd.textContent=fmtTime(c.t[i]);tip.append(hd);
      ts.map((t,j)=>[t,ser[j][i]]).sort((a,b)=>b[1]-a[1]).forEach(([t,v])=>{const r=document.createElement('div');r.className='r';const k=document.createElement('i');k.style.background=CH_C[t];const nm=document.createElement('span');nm.textContent=chName(t);const b=document.createElement('b');b.textContent=v;r.append(k,b,nm);tip.append(r)});
      tip.hidden=false;const bx=svg.getBoundingClientRect(),px=x/W0*bx.width,tw=tip.offsetWidth;tip.style.left=Math.max(4,Math.min(bx.width-tw-4,px+(px>bx.width/2?-tw-12:12)))+'px';tip.style.top='34px'},
    at=ev=>{const bx=svg.getBoundingClientRect(),x=(ev.clientX-bx.left)/bx.width*W0;return clamp(Math.round((x-L)/pw*(n-1)),0,n-1)},hide=()=>{cross.setAttribute('visibility','hidden');tip.hidden=true};
  let ki=n-1;hit.onpointermove=ev=>{ki=at(ev);show(ki)};hit.onpointerdown=ev=>{ki=at(ev);show(ki)};hit.onpointerleave=hide;hit.onblur=hide;hit.onfocus=()=>show(ki);hit.onkeydown=ev=>{if(ev.key==='ArrowLeft'||ev.key==='ArrowRight'){ev.preventDefault();ki=clamp(ki+(ev.key==='ArrowRight'?1:-1),0,n-1);show(ki)}};
  const lg=$('#chLeg');lg.replaceChildren();for(const[j,t]of ts.entries()){const s=document.createElement('span'),k=document.createElement('i');k.style.background=dashBg(CH_C[t],j);s.append(k,document.createTextNode(chName(t)));lg.append(s)}
  $('#chCap').textContent=CHN[chKind]+' مع الوقت';
  const tb=document.createElement('table'),hr=document.createElement('tr'),th0=document.createElement('th');th0.textContent='الوقت';hr.append(th0);for(const t of ts){const th=document.createElement('th');th.textContent=chName(t);hr.append(th)}tb.append(hr);
  const ev=Math.max(1,Math.round(n/12));for(let i=0;i<n;i+=ev){const tr=document.createElement('tr'),td=document.createElement('td');td.textContent=fmtTime(c.t[i]);tr.append(td);ts.forEach((t,j)=>{const d=document.createElement('td');d.textContent=ser[j][i];tr.append(d)});tb.append(tr)}$('#chTbl').replaceChildren(tb);
  document.querySelectorAll('[data-ch]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.ch===chKind))}
document.querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>{chKind=b.dataset.ch;$('#chTip').hidden=true;chartDraw()});

// ================= market and ally aid =================
const mkOf=tm=>{if(!S.mk)S.mk=[0,1,2,3].map(()=>({a:1,b:1}));return S.mk[tm]};
const mkPrice=(tm,d)=>{const m=mkOf(tm);return d==='fg'?Math.round(60*m.a):Math.round(120*m.b)};
function trade(tm,d){const m=mkOf(tm),r=S.res[tm],give=d==='fg'?'food':'gold',get=d==='fg'?'gold':'food';if(r[give]<100)return 'cost';const v=mkPrice(tm,d);r[give]-=100;r[get]+=v;
  if(d==='fg'){m.a=Math.max(.45,m.a*.92);m.b=Math.min(1.15,m.b*1.02)}else{m.b=Math.max(.45,m.b*.92);m.a=Math.min(1.15,m.a*1.02)}S.stats[tm].trade=(S.stats[tm].trade||0)+1;return v}
function mkTick(){if(!S.mk)return;for(const m of S.mk){m.a+=(1-m.a)*.02;m.b+=(1-m.b)*.02}}
function allyOf(tm){for(const t of S.teams)if(t!==tm&&S.ally[t]===S.ally[tm]&&!S.dead.includes(t))return t;return -1}
function gift(tm,to,r){if(to===tm||!S.teams.includes(to)||S.ally[to]!==S.ally[tm]||S.dead.includes(to))return false;r=r==='gold'?'gold':'food';if(S.res[tm][r]<100)return 'cost';
  S.res[tm][r]-=100;S.res[to][r]+=100;S.stats[tm].gift=(S.stats[tm].gift||0)+100;note(to,`وصلك ١٠٠ ${RN[r]} من ${teamName(tm)}`,'good',0,'loot');return true}
function aiAid(ai,RS){const tm=ai.team;if(S.t<(ai.aid||150))return;ai.aid=S.t+60;for(const t of HUM){if(t===tm||S.ally[t]!==S.ally[tm]||S.dead.includes(t))continue;const R=S.res[t],r=R.food<=R.gold?'food':'gold';
  if(R[r]<120&&RS[r]>450){RS[r]-=150;R[r]+=150;note(t,`حليفك أرسل لك ١٥٠ ${RN[r]} يساعدك`,'good',0,'loot')}}}
function aiTrade(tm,blds,RS){if(!blds.some(b=>b.type==='market'&&b.done))return;if(RS.food>700&&RS.food>RS.gold*2.6&&mkOf(tm).a>.7)trade(tm,'fg');else if(RS.gold>700&&RS.gold>RS.food*2.6&&mkOf(tm).b>.7)trade(tm,'gf')}

// ================= quick chat and map pings =================
const PMSG={help:'ساعدني!',atk:'نهجم هنا!',warn:'انتبه، العدو هنا!',ok:'تمام!',gl:'حظ موفق!',gg:'لعبة حلوة!'},PCOL={help:'#ff6b5a',atk:'#ffd24a',warn:'#ff9a3a'},PINGS=[];
let pingT={};
function showPing(m,x,y){if(x==null)return;addFx('ping',x,y,{c:PCOL[m]||'#fff'});PINGS.push({x,y,c:PCOL[m]||'#fff',t:performance.now()});if(PINGS.length>6)PINGS.shift()}
function ping(tm,m,x,y){if(!PMSG[m]||S.t-(pingT[tm]??-9)<1.2)return false;pingT[tm]=S.t;const loc=!!PCOL[m]&&Number.isFinite(x)&&Number.isFinite(y),go=loc?[x,y]:0,who=teamName(tm);
  const al=S.teams.filter(t=>t!==tm&&S.ally[t]===S.ally[tm]&&!S.dead.includes(t)),to=al.length?al:S.teams.filter(t=>t!==tm);
  for(const t of to){if(HUM.includes(t)){if(t===ME&&loc)showPing(m,x,y);note(t,`${who}: ${PMSG[m]}`,'ping',go,'ping')}
    else if(loc&&al.includes(t)&&S.ai[t]&&m!=='ok'){const ai=S.ai[t];ai.ord={k:m,x,y,until:S.t+45,to:tm}}}
  return true}
function aiOrder(ai,army){const o=ai.ord;if(!o)return false;if(S.t>o.until){ai.ord=null;return false}
  if(!o.sent){o.sent=1;const go=army.filter(u=>u.st!=='atk'||Math.hypot(u.x-o.x,u.y-o.y)>14*TS);if(go.length>=2){moveGroup(go,o.x,o.y,true);note(o.to,`${teamName(ai.team)}: ${o.k==='atk'?'معك! جيشي رايح للمكان':'جاي أساعدك!'}`,'ping',[o.x,o.y],'ping')}
    else{note(o.to,`${teamName(ai.team)}: ما عندي جيش الحين، بجهّز وأجي`,'ping',0,'ping');ai.ord=null;return false}}
  return true}

// ================= commands (shared by local play and the online host) =================
function command(tm,units,wx,wy,hit,rt,line){
  if(!units.length)return;
  for(const u of units){u.pat=null;u.guard=0;u.unl=0;u.exp=0}
  const trs=units.filter(u=>u.type==='trader');if(trs.length&&!rt&&MKT(hit)&&friendly0(tm,hit.team)){let ok=0;for(const u of trs)if(setTrade(u,hit)===true)ok++;if(!ok)note(tm,'هذا السوق قريب. جمل التجارة يحتاج سوق يبعد عن سوقك','bad');const rest=units.filter(u=>u.type!=='trader');if(rest.length)moveGroup(rest,wx,wy,true,line);return}
  if(rt){moveGroup(units,wx,wy,false,line);return}
  if(hit&&hit.hp>0&&isEnemy(tm,hit.team)){const at=units.filter(u=>u.type!=='carv'&&u.type!=='transport');at.forEach(u=>setAttack(u,hit));const rest=units.filter(u=>!at.includes(u));if(rest.length)moveGroup(rest,wx,wy,false);return}
  const ws=units.filter(u=>u.type==='worker'),mil=units.filter(u=>u.type!=='worker');
  if(hit&&hit.k==='u'&&hit.type==='gazelle'&&ws.length){ws.forEach(u=>setAttack(u,hit));if(mil.length)moveGroup(mil,wx,wy,true,line);return}
  if(hit&&hit.k==='u'&&hit.type==='transport'&&hit.team===tm){const land=units.filter(u=>!u.nav&&u.type!=='carv');if(land.length){land.forEach(u=>setBoard(u,hit));return}}
  if(hit&&hit.k==='r'&&ws.length){ws.forEach(u=>setGather(u,hit));if(mil.length)moveGroup(mil,wx,wy,true,line);return}
  if(hit&&hit.k==='b'&&hit.team===tm&&ws.length&&(!hit.done||hit.hp<hit.mhp)){ws.forEach(u=>setBuild(u,hit));if(mil.length)moveGroup(mil,wx,wy,true,line);return}
  moveGroup(units,wx,wy,true,line);
  if(!swimPx(wx,wy))for(const u of units)if(u.type==='transport'&&cargoN(u))u.unl=1;
}
function wallTiles(a,b){const dx=b[0]-a[0],dy=b[1]-a[1],h=Math.abs(dx)>=Math.abs(dy),n=Math.min(23,Math.abs(h?dx:dy)),s=Math.sign(h?dx:dy)||1,o=[];for(let i=0;i<=n;i++)o.push(h?[a[0]+i*s,a[1]]:[a[0],a[1]+i*s]);return o}
function placeWall(tm,pts,workers,lt){lt=lt==='ditch'?'ditch':'wall';if(!Array.isArray(pts))return 'spot';const c=bc(tm,lt),ws=workers.filter(w=>w.type==='worker'),made=[];let why='spot';
  for(const p of pts.slice(0,24)){const x=p[0]|0,y=p[1]|0;if(!inMap(x,y)||!canPlace(lt,x,y,0,tm===ME))continue;if(!afford(tm,c)){why='cost';break}pay(tm,c);made.push(mkBld(lt,tm,x,y,false))}
  if(!made.length)return why;if(ws.length){const per=ws.map(()=>[]);made.forEach((b,i)=>per[Math.floor(i*ws.length/made.length)].push(b.id));
    ws.forEach((w,i)=>{const l=per[i];if(!l.length)return;const cur=w.st==='build'&&S.ents.get(w.bid);if(cur&&(!cur.done||cur.hp<cur.mhp))w.bq.push(...l);else{setBuild(w,S.ents.get(l[0]));w.bq=l.slice(1)}})}
  return made.length}
function gateSwap(tm,tx,ty){if(!inMap(tx,ty))return;for(const e of S.ents.values())if(e.k==='b'&&e.type==='wall'&&e.team===tm&&e.tx===tx&&e.ty===ty){S.ents.delete(e.id);sel.delete(e.id);markRect(e,0);wallMark(e,false);if(e.done)S.res[tm].food+=3;return}}
function placeBld(tm,type,tx,ty,workers){if(type==='gate'||type==='wtower'){if(!reqOk(tm,type))return 'req';if(!afford(tm,bc(tm,type)))return 'cost';gateSwap(tm,tx,ty)}const d=BLDS[type];if(!d||!canPlace(type,tx,ty,0,tm===ME))return 'spot';if(d.water&&!nearWater(tx,ty,d.w,d.h))return 'water';
  if(d.max&&[...S.ents.values()].filter(e=>e.k==='b'&&e.team===tm&&e.type===type).length>=d.max)return 'max';if(!reqOk(tm,type))return 'req';const cost=bc(tm,type);if(!afford(tm,cost))return 'cost';
  pay(tm,cost);const b=mkBld(type,tm,tx,ty,false);
  for(const w of workers){if(w.type!=='worker')continue;const cur=w.st==='build'&&S.ents.get(w.bid);if(cur&&(!cur.done||cur.hp<cur.mhp))w.bq.push(b.id);else setBuild(w,b)}
  return b}
const friendly0=(a,b)=>a===b||(b>=0&&b<NEU&&S.ally[a]===S.ally[b])||(b===NEU&&false);
function setRally(b,x,y,h){const hit=h&&S.ents.get(h);b.rally={x,y,rid:hit&&(hit.k==='r'||(hit.k==='b'&&hit.team===b.team))?hit.id:0}}
function applyCmd(tm,c){
  const own=id=>{const e=S.ents.get(id);return e&&e.team===tm?e:null};
  const units=()=>(c.ids||[]).map(own).filter(e=>e&&e.k==='u');
  switch(c.c){
    case 'go':return command(tm,units(),c.x,c.y,c.h?S.ents.get(c.h):null,c.r,c.f);
    case 'stop':units().forEach(u=>{u.bq=[];u.pat=null;u.guard=0;u.unl=0;u.exp=0;idle(u)});return;
    case 'explore':units().forEach(u=>{if(u.type!=='scout')return;u.pat=null;u.guard=0;u.ev=[];u.exp=1;idle(u)});return;
    case 'route':{let ok=0,why='';units().forEach(u=>{if(u.type!=='trader')return;const r=setTrade(u,null);if(r===true)ok++;else why=r});if(!ok&&why)note(tm,why==='none'?'ابنِ سوق أول':'ما فيه سوق بعيد. ابنِ سوق ثاني بعيد عن الأول، أو خلّ حليفك يبني سوق','bad');return}
    case 'dip':return dip(tm,c.to,c.d==='ally'?'ally':'truce');
    case 'patrol':units().forEach(u=>{if(u.type==='worker'||u.type==='carv')return;u.guard=0;u.unl=0;u.pat={ax:u.x,ay:u.y,bx:c.x,by:c.y,l:1};if(u.nav)moveGroup([u],c.x,c.y,true);else setMove(u,c.x,c.y,true)});return;
    case 'guard':{const g=S.ents.get(c.t);if(!g||g.k!=='u'||!friendly0(tm,g.team))return;units().forEach(u=>{if(u.id===g.id||u.nav!==g.nav)return;u.pat=null;u.unl=0;u.guard=g.id;u.gq=0;idle(u)});return}
    case 'unload':{const s=own(c.id);if(s&&s.type==='transport')unload(s);return}
    case 'abil':return useAbil(own(c.id));
    case 'place':return placeBld(tm,c.t,c.tx,c.ty,units());
    case 'wall':return placeWall(tm,c.pts,units(),c.t);
    case 'train':{const b=own(c.b);return b&&b.k==='b'&&b.done?train(b,c.t):false}
    case 'unq':{const b=own(c.b);if(b&&b.k==='b')unqueue(b,c.i);return}
    case 'rally':{const b=own(c.b);if(b&&b.k==='b')setRally(b,c.x,c.y,c.h);return}
    case 'cry':return useAbil(own(c.id));
    case 'trade':{const b=own(c.b);if(!b||b.type!=='market'||!b.done)return;return trade(tm,c.d==='gf'?'gf':'fg')}
    case 'gift':return gift(tm,+c.to,c.r);
    case 'ping':return ping(tm,c.m,+c.x,+c.y);
    case 'quit':{if(S.mode==='coop')for(const t of HUM)if(t!==tm)note(t,'صاحبك طلع من المعركة، كمّل لحالك','bad');for(const e of[...S.ents.values()])if(e.team===tm&&e.k==='b')kill(e,null);return}
  }
}

// ================= game flow =================
function step(dt){
  S.t+=dt;pathBudget=16;computePop();
  for(const e of S.ents.values()){if(e.k==='u'){CURA=e.team<NEU?S.ally[e.team]:-1;updUnit(e,dt)}else if(e.k==='b'){CURA=-1;updBld(e,dt)}}CURA=-1;
  separate();CURA=-1;updProj(dt);
  for(const tm of aiTeams){const ai=S.ai[tm];if(!ai)continue;ai.nt-=dt;if(ai.nt<=0){ai.nt=1;aiThink(ai)}}
  const st=S.storm;if(st){if(!st.w&&S.t>=st.at-10){st.w=1;noteAll('عاصفة رملية جاية! بتقل الرؤية على الكل','bad',0,'storm')}if(S.t>st.until){const g=170+Math.random()*80;S.storm={at:S.t+g,until:S.t+g+28,w:0}}}
  if(S.carv&&S.t>=S.carv.next){S.carv.next=S.t+(seaI()===2?55+Math.random()*30:100+Math.random()*60);spawnCaravan()}
  const ni=nightI();if(ni>=1&&!S.nn){S.nn=1;noteAll('حلّ الليل: الرؤية تقل، والمشاعل تنوّر حول القلاع والأبراج','',0,'owl')}else if(ni===0&&S.nn)S.nn=0;
  S.ht=(S.ht||0)+dt;if(S.ht>=1){S.ht=0;healTick();mkTick();truceTick();if(S.sea){seaTick();S.spT=(S.spT||0)+1;if(S.spT>=6){S.spT=0;springTick()}}}
  if(S.fl)floodTick();
  if(S.sv)survTick(dt);
  S.chT=(S.chT||0)+dt;if(S.chT>=15){S.chT=0;chSample()}
  if(S.tut)tutTick();
  if(S.camp&&!S.over)campTick();
  visT-=dt;if(visT<=0){visT=.2;computeVis()}
  endT-=dt;if(endT<=0){endT=1;checkEnd()}
}
function healTick(){for(const h of S.ents.values()){if(h.k!=='u'||!isHero(h.type)||h.team>=NEU||hlv(h.team)<5)continue;for(const u of S.ents.values())if(u.k==='u'&&u.team===h.team&&u!==h&&!u.nav&&u.hp<u.mhp&&Math.hypot(u.x-h.x,u.y-h.y)<4*TS)u.hp=Math.min(u.mhp,u.hp+1.5)}const ks=[];for(const e of S.ents.values())if(e.k==='b'&&e.type==='keep'&&e.done)ks.push(e);if(!ks.length)return;
  for(const u of S.ents.values()){if(u.k!=='u'||u.team>=NEU||u.st!=='idle'||u.hp>=u.mhp||u.type==='worker'||u.nav||S.t-u.lh<6)continue;for(const k of ks)if(k.team===u.team&&Math.hypot(k.x-u.x,k.y-u.y)<7*TS){u.hp=Math.min(u.mhp,u.hp+3);break}}}
function checkEnd(){
  if(!S.camp&&!S.sv)for(const e of S.ents.values())if(e.k==='b'&&e.type==='wonder'&&e.done&&e.wt&&S.t>=e.wt&&!S.dead.includes(e.team)){S.over=true;S.win=S.ally[e.team];S.wby=e.team;if(ROLE==='host')hostEnd();endGame(S.win===S.ally[ME]);return}
  for(const t of S.teams)if(!(S.sv&&t===1)&&!S.dead.includes(t)&&!alive(t)){S.dead.push(t);for(const e of[...S.ents.values()])if(e.k==='u'&&e.team===t)kill(e,null);if(t!==ME&&S.teams.length>2)noteAll(`انهزم ${teamName(t)}`,friendly(t)?'bad':'good');if(NET4(S.mode)&&HUM.includes(t))note(t,'انهزمت! تقدر تتفرّج على المعركة لين تخلص','bad')}
  const groups=new Set(S.teams.filter(t=>!S.dead.includes(t)).map(t=>S.ally[t]));
  const meDead=HUM.every(t=>S.dead.includes(t))||(ROLE==='solo'&&S.dead.includes(ME));
  if(groups.size<=1||meDead){S.over=true;S.win=groups.size===1?[...groups][0]:-1;if(ROLE==='host')hostEnd();endGame(S.win===S.ally[ME]&&(S.mode==='coop'||!S.dead.includes(ME)))}
}
function mkAlly(M){const a=new Array(WF+1).fill(-1);for(const t of M.teams)a[t]=M.ally[t];a[NEU]=99;a[GZ]=98;a[WF]=97;return a}
function newGame(o){
  const M=MODES[o.mode],cc=o.cc||0,C=o.camp!=null?CAMPS[cc].m[o.camp]:null;rpOff();REC=null;ED=null;
  let g=null,th=THEMES[o.theme]?o.theme:'desert',map=o.map,sym=M.teams.length>2?4:2;
  if(o.cmap){g=useCmap(o.cmap);th=o.cmap.th;sym=o.cmap.sym;map=mapKey(o.cmap.w)}
  else{alloc(MAPS[map].w);let sd=o.seed!=null?o.seed:(Math.random()*2147483647)|0;while(!g){g=genMap(sd,sym,th);sd=(Math.random()*2147483647)|0}}
  const R=mulberry((o.seed||g.seed)^0x51ed),pick=v=>TRIBES[v]?v:TK[(R()*TK.length)|0];
  S={v:2,seed:g.seed,diff:o.diff,mode:o.mode,map,sym,theme:th,camp:C?{c:cc,i:o.camp,arrived:0,esc:0,hero:0}:null,teams:M.teams.slice(),ally:mkAlly(M),dead:[],t:0,nextId:1,res:[],stats:[],up:[],ents:new Map(),proj:[],explored:new Uint8Array(MW*MH),ai:{},over:false,
    storm:o.mode==='tut'?null:{at:230+Math.random()*60,until:0,w:0},carv:o.mode==='tut'||(C&&C.obj.k==='escort')?null:{next:120+Math.random()*40},tut:o.mode==='tut'?{i:0}:null,
    tribe:[0,1,2,3].map(t=>pick(C&&C.tribe&&t===0?C.tribe:o.tribes&&o.tribes[t])),daily:o.daily||null,wk:o.wk||null,cmap:o.cmap||null};
  if(S.storm)S.storm.until=S.storm.at+28;
  S.sea=!S.tut&&!C&&o.mode!=='edit'?1:0;
  S.col=pickCols(o.cols||[prefs.col|0]);S.emb=[0,1,2,3].map(t=>{const w=o.embs?o.embs[t]:t===0?myEmb():null;return w!=null&&w>=0?w:TEMB[S.tribe[t]]||0});
  S.hl=[0,1,2,3].map(t=>o.hls?o.hls[t]||(C?1:{easy:1,normal:2,hard:3,expert:5}[o.diff]||1):t===0?hlvOf(prefs.hx):C?1:{easy:1,normal:2,hard:3,expert:5}[o.diff]||1);applyCols(S.col,S.emb);
  S.fl=!S.tut&&!C&&!o.cmap&&terr.some(v=>v===4)?{next:330+Math.random()*90,until:0,on:0,n:0,w:0}:null;
  for(let t=0;t<4;t++){S.res[t]={food:200,gold:100};S.stats[t]=mkStats();S.up[t]={melee:0,ranged:0,armor:0,gather:0}}
  setRoles();
  if(o.diff==='hard'||o.diff==='expert')for(const t of aiTeams)if(!friendly(t)){S.res[t].food+=o.diff==='expert'?250:150;S.res[t].gold+=o.diff==='expert'?200:100}
  if(S.tut){S.res[0]={food:450,gold:250}}
  if(o.mode==='surv'){S.res[0]={food:550,gold:350};S.sv={n:0,next:(SVD[o.diff]||SVD.normal).first,w:0,rt:0}}
  for(const tm of aiTeams)S.ai[tm]=aiNew(tm);
  if(S.tut)S.ai[1].passive=true;
  rebuildBlk();for(const r of g.res)mkRes(r.t,r.x,r.y,r.amt);
  for(const tm of S.teams){if(o.mode==='surv'&&tm===1)continue;const p=baseOf(tm),k=mkBld('keep',tm,p[0],p[1],true);
    const ring=ringTiles(k,1).filter(([x,y])=>walk(x,y));for(let i=0;i<5;i++){const t=ring[Math.floor(i*ring.length/5)],w=mkUnit('worker',tm,(t[0]+.5)*TS,(t[1]+.5)*TS);
      if(HUM.includes(tm)&&!S.tut){const r=nearestRes(i<3?'food':'gold',k.x,k.y,30*TS);if(r)setGather(w,r)}}}
  waterComps();if(C)campSetup(C);spawnAnimals(g.seed);GRP=[[],[],[]];afterLoad();cam.z=W<700?1.15:1.1;goKeep();
}
function setRoles(){HUM=ROLE==='solo'?[0]:ROLE==='host'&&NET4(S.mode)?[0,...[...PEERS.values()].filter(p=>p.team!=null&&!p.ai).map(p=>p.team)]:[0,GT()];
  aiTeams=S.teams.filter(t=>!HUM.includes(t));for(const t of aiTeams)if(!S.ai[t])S.ai[t]=aiNew(t)}
function afterLoad(){if(ICONK!==TEAM[ME].m)makeIcons();rDirty.clear();EVQ={};waterComps();rebuildWalls();wadiList();formOn=false;cmdMode=null;for(let y=0;y<FH;y++)for(let x=0;x<FW;x++)fexp[y*FW+x]=S.explored[idx(x/FR|0,y/FR|0)];helpT={};lastAlert={};visT=0;endT=1;computePop();prepTerrain();prepMini();computeVis();sel=new Set();placing=null;retreat=false;FX.length=0;panelSig='';tutUI()}
function serialize(){return{v:2,seed:S.seed,diff:S.diff,mode:S.mode,map:S.map,sym:S.sym,theme:S.theme,camp:S.camp,teams:S.teams,ally:S.ally,dead:S.dead,t:S.t,nextId:S.nextId,res:S.res,stats:S.stats,up:S.up,ents:[...S.ents.values()],proj:S.proj,explored:Array.from(S.explored),ai:S.ai,storm:S.storm,carv:S.carv,tut:S.tut,grp:GRP,cam:{x:cam.x,y:cam.y,z:cam.z},tribe:S.tribe,daily:S.daily,cmap:S.cmap,nn:S.nn,mk:S.mk||null,fl:S.fl||null,sv:S.sv||null,ch:S.ch||null,chT:S.chT||0,tr:S.tr||null,trn:S.trn||null,dc:S.dc||null,sea:S.sea||0,sn:S.sn,col:S.col,emb:S.emb,hl:S.hl,wk:S.wk||null}}
function load(d){
  try{if(!d||d.v!==2||!Array.isArray(d.ents)||!MAPS[d.map]||!MODES[d.mode])return false;rpOff();REC=null;ED=null;let g;if(d.cmap)g=useCmap(d.cmap);else{alloc(MAPS[d.map].w);g=genMap(d.seed,d.sym,d.theme)}if(!g)return false;
    S={...d,ents:new Map(),proj:d.proj||[],explored:new Uint8Array(MW*MH),over:false};if(!S.hl)S.hl=[1,1,1,1];applyCols(S.col,S.emb);if(S.fl)for(let n=1;n<=S.fl.n;n++)floodGrow(n,false);(d.explored||[]).forEach((v,i)=>{if(i<MW*MH)S.explored[i]=v?1:0});
    if(!Array.isArray(S.tribe))S.tribe=['','','',''];if(S.ally.length<=WF){S.ally=S.ally.slice();S.ally[GZ]=98;S.ally[WF]=97}if(S.camp&&S.camp.c==null)S.camp.c=0;
    ROLE='solo';ME=0;setRoles();rebuildBlk();for(const e of d.ents){if(e.k==='u'&&!e.bq)e.bq=[];S.ents.set(e.id,e);if(e.k!=='u')markRect(e,2)}
    for(const tm of aiTeams)if(!S.ai[tm])S.ai[tm]=aiNew(tm);GRP=Array.isArray(d.grp)?d.grp:[[],[],[]];
    afterLoad();if(d.cam){cam.x=d.cam.x;cam.y=d.cam.y;cam.z=d.cam.z;clampCam()}return true}
  catch(e){console.warn(e);return false}
}
function saveGame(){if(S&&running&&!S.over&&ROLE==='solo')store.set(SAVE,serialize())}

// ================= audio =================
let AC=null;
function audio(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume().catch(()=>{})}
function tone(f,d,type,v,f2){if(!AC)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v||.06,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d+.02)}
function noise(d,v,f){if(!AC)return;const t=AC.currentTime,n=Math.floor(AC.sampleRate*d),b=AC.createBuffer(1,n,AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n);const s=AC.createBufferSource(),fl=AC.createBiquadFilter(),g=AC.createGain();s.buffer=b;fl.type='bandpass';fl.frequency.value=f;g.gain.value=v;s.connect(fl).connect(g).connect(AC.destination);s.start(t)}
const SFX={ping:()=>{tone(880,.08,'sine',.06);setTimeout(()=>tone(1320,.11,'sine',.05),90)},flood:()=>{noise(1.2,.16,420);setTimeout(()=>noise(.9,.12,300),500)},sel:()=>tone(700,.05,'triangle',.05),ok:()=>{tone(520,.06,'triangle',.05);setTimeout(()=>tone(780,.07,'triangle',.05),55)},hit:()=>noise(.06,.12,1200),bow:()=>noise(.08,.07,2600),throw:()=>tone(160,.25,'sine',.07,70),boom:()=>noise(.3,.25,260),
  done:()=>{tone(523,.12,'triangle');setTimeout(()=>tone(659,.12,'triangle'),110);setTimeout(()=>tone(784,.22,'triangle'),220)},train:()=>tone(440,.09,'triangle',.05,560),alert:()=>{tone(233,.2,'square',.04);setTimeout(()=>tone(196,.28,'square',.04),220)},bad:()=>tone(190,.12,'sawtooth',.03),
  win:()=>[523,659,784,1047].forEach((f,i)=>setTimeout(()=>tone(f,.3,'triangle',.07),i*150)),lose:()=>[392,330,262].forEach((f,i)=>setTimeout(()=>tone(f,.4,'triangle',.07),i*220))};
Object.assign(SFX,{drum:()=>[0,200,400,520,640].forEach((d,i)=>setTimeout(()=>{tone(i%2?92:66,.24,'sine',.2,44);noise(.1,.1,170)},d)),
  camel:()=>{tone(150,.32,'sawtooth',.04,92);setTimeout(()=>tone(118,.34,'sawtooth',.035,78),170)},horse:()=>[700,840,690,790,620,520].forEach((f,i)=>setTimeout(()=>tone(f,.075,'sawtooth',.025,f*.92),i*55)),
  howl:()=>{tone(360,1,'sine',.05,560);setTimeout(()=>tone(560,.7,'sine',.045,320),850)},splash:()=>{noise(.45,.13,900);setTimeout(()=>noise(.25,.07,1600),120)},
  fanfare:()=>[523,659,784,659,1047].forEach((f,i)=>setTimeout(()=>tone(f,.26,'square',.035),i*130)),owl:()=>{tone(430,.22,'sine',.05,390);setTimeout(()=>tone(390,.42,'sine',.05,340),300)},
  volley:()=>{for(let i=0;i<5;i++)setTimeout(()=>noise(.07,.06,2800),i*70)}});
Object.assign(SFX,{cry:()=>{tone(330,.18,'sawtooth',.05,520);setTimeout(()=>tone(440,.3,'sawtooth',.05,660),150)},storm:()=>noise(1.2,.12,500),loot:()=>{tone(880,.08,'triangle',.05);setTimeout(()=>tone(1175,.12,'triangle',.05),80)},cara:()=>{tone(392,.15,'triangle',.05);setTimeout(()=>tone(494,.2,'triangle',.05),160)}});
const sfxLast={};
function sfx(k){if(!prefs.sound||!AC||!running&&k!=='win'&&k!=='lose')return;const now=performance.now();if(now-(sfxLast[k]||0)<(k==='hit'||k==='bow'?70:k==='camel'||k==='horse'||k==='howl'?1600:40))return;sfxLast[k]=now;try{SFX[k]()}catch(e){}}
// ================= drawing primitives =================
function ell(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,PI2);c.fill()}
function circ(c,x,y,r){c.beginPath();c.arc(x,y,Math.max(.1,r),0,PI2);c.fill()}
function line(c,x0,y0,x1,y1){c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()}
function tri(c,x,y,hw,h){c.beginPath();c.moveTo(x-hw,y);c.lineTo(x,y-h);c.lineTo(x+hw,y);c.fill()}
function block(c,x,y,w,d,h,top,front,cren){c.fillStyle=front;c.fillRect(x,y+d-h,w,h);c.fillStyle='rgba(60,30,10,.18)';c.fillRect(x+w*.82,y+d-h,w*.18,h);c.fillStyle=top;c.fillRect(x,y-h,w,d);
  if(cren){c.fillStyle=cren;const n=Math.max(2,Math.round(w/8)),s=w/n;for(let i=0;i<n;i++)tri(c,x+i*s+s/2,y+d-h,s/2-1,5)}}
function twin(c,x,y){c.fillStyle=MUD.w;c.beginPath();c.moveTo(x-3,y);c.lineTo(x,y-5);c.lineTo(x+3,y);c.fill()}
function flag(c,x,y,col,T,len){c.strokeStyle='#4a3020';c.lineWidth=1.6;line(c,x,y,x,y-len);const w=Math.sin(T*4+x*.05)*2.5;c.fillStyle=col;c.beginPath();c.moveTo(x,y-len);c.quadraticCurveTo(x+8,y-len-2+w,x+16,y-len+2+w);c.lineTo(x,y-len+9);c.fill()}
function shadow(c,X,Y,w,h){c.fillStyle='rgba(70,40,10,.22)';ell(c,X+w*.58,Y+h*.78,w*.56,h*.3)}
function rtower(c,cx,cy,r,h,col,T){c.fillStyle=MUD.f;c.fillRect(cx-r,cy-h,2*r,h);ell(c,cx,cy,r,r*.42);c.fillStyle='rgba(60,30,10,.22)';c.fillRect(cx+r*.4,cy-h,r*.6,h);c.fillStyle=MUD.t;ell(c,cx,cy-h,r+1,(r+1)*.42);
  c.fillStyle=MUD.c;for(let k=0;k<5;k++){const a=Math.PI*(.1+k*.2);tri(c,cx+Math.cos(a)*r*.95,cy-h+Math.sin(a)*r*.4,3,5)}c.fillStyle=MUD.w;c.fillRect(cx-1.5,cy-h*.62,3,7);if(col)flag(c,cx,cy-h-2,col,T,18)}
function banner(c,x,y,col){c.fillStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(x+7,y);c.lineTo(x+7,y+15);c.lineTo(x+3.5,y+12);c.lineTo(x,y+15);c.fill()}

// ================= buildings art =================
const BDRAW={
  keep(c,X,Y,col,T){shadow(c,X,Y,96,96);rtower(c,X+13,Y+24,11,30);rtower(c,X+83,Y+24,11,30);
    block(c,X+8,Y+22,80,60,24,MUD.t,MUD.f,MUD.c);c.fillStyle='#c4925a';c.fillRect(X+18,Y+8,60,36);
    block(c,X+31,Y+40,34,18,52,MUD.t,MUD.f,MUD.c);twin(c,X+41,Y+24);twin(c,X+55,Y+24);twin(c,X+48,Y+40);flag(c,X+48,Y-12,col.m,T,26);
    rtower(c,X+13,Y+86,12,32);rtower(c,X+83,Y+86,12,32);
    c.fillStyle=MUD.w;c.beginPath();c.moveTo(X+39,Y+82);c.lineTo(X+39,Y+70);c.quadraticCurveTo(X+48,Y+60,X+57,Y+70);c.lineTo(X+57,Y+82);c.fill();
    c.fillStyle='#7a4a24';c.fillRect(X+42,Y+71,12,11);banner(c,X+28,Y+60,col.m);banner(c,X+61,Y+60,col.m);twin(c,X+24,Y+76);twin(c,X+72,Y+76)},
  house(c,X,Y,col,T){shadow(c,X,Y,64,64);c.strokeStyle='rgba(110,80,45,.8)';c.lineWidth=1;line(c,X+8,Y+22,X+1,Y+12);line(c,X+56,Y+22,X+63,Y+12);line(c,X+8,Y+46,X+1,Y+58);line(c,X+56,Y+46,X+63,Y+58);
    const x0=X+6,x1=X+58,yt=Y+12,yb=Y+46;c.fillStyle='#2d2521';c.beginPath();c.moveTo(x0,yb);c.lineTo(x0+2,yt+8);
    for(let i=0;i<3;i++){const xb=x0+2+(x1-x0-4)*((i+1)/3),xm=x0+2+(x1-x0-4)*((i+.5)/3);c.quadraticCurveTo(xm,yt-7,xb,yt+8)}c.lineTo(x1,yb);c.closePath();c.fill();
    c.save();c.clip();c.strokeStyle='#40362f';c.lineWidth=2;for(let x=x0+3;x<x1;x+=6)line(c,x,yt-8,x,yb);c.restore();
    c.fillStyle='#1c1613';c.fillRect(x0,yb,x1-x0,11);c.fillStyle='#a6322a';c.fillRect(x0+3,yb+2,x1-x0-6,5);c.fillStyle='#f1e6cf';for(let x=x0+6;x<x1-5;x+=6)tri(c,x,yb+7,2,4);
    c.fillStyle='#0f0b09';c.fillRect(X+27,yb,10,11);flag(c,x1-5,yt+3,col.m,T,14)},
  store(c,X,Y,col,T){shadow(c,X,Y,64,64);block(c,X+8,Y+24,48,28,20,MUD.t,MUD.f,MUD.c);c.fillStyle=MUD.w;c.fillRect(X+27,Y+40,10,12);c.fillStyle=col.m;c.fillRect(X+8,Y+33,48,3);
    c.fillStyle='#9a6a3a';ell(c,X+11,Y+56,5.5,4.5);ell(c,X+19,Y+58,5.5,4.5);ell(c,X+14,Y+51,5,4);c.fillStyle='#5e3c1e';circ(c,X+11,Y+53,1.4);circ(c,X+19,Y+55,1.4);
    c.fillStyle='#d9a21f';ell(c,X+50,Y+57,8,4.5);c.fillStyle='#f6cf4a';ell(c,X+49,Y+55,4.5,2.5)},
  barracks(c,X,Y,col,T){shadow(c,X,Y,96,96);c.fillStyle='#d2ac70';c.fillRect(X+6,Y+44,84,46);
    block(c,X+6,Y+30,84,22,28,MUD.t,MUD.f,MUD.c);c.fillStyle=MUD.w;c.beginPath();c.moveTo(X+42,Y+52);c.lineTo(X+42,Y+38);c.quadraticCurveTo(X+48,Y+31,X+54,Y+38);c.lineTo(X+54,Y+52);c.fill();
    twin(c,X+20,Y+38);twin(c,X+76,Y+38);banner(c,X+28,Y+28,col.m);banner(c,X+61,Y+28,col.m);
    c.fillStyle=MUD.t;c.fillRect(X+6,Y+52,4,36);c.fillRect(X+86,Y+52,4,36);block(c,X+6,Y+86,32,4,7,MUD.t,MUD.f,null);block(c,X+58,Y+86,32,4,7,MUD.t,MUD.f,null);
    c.strokeStyle='#5d3b1f';c.lineWidth=2;line(c,X+15,Y+68,X+36,Y+68);for(let i=0;i<4;i++){c.strokeStyle='#6b4423';line(c,X+18+i*5,Y+72,X+18+i*5,Y+52);c.fillStyle='#d9dde2';tri(c,X+18+i*5,Y+52,2,5)}
    c.strokeStyle='#6b4423';c.lineWidth=3;line(c,X+68,Y+80,X+68,Y+60);line(c,X+60,Y+66,X+76,Y+66);c.fillStyle='#d8c08a';circ(c,X+68,Y+58,4.5)},
  stable(c,X,Y,col,T){shadow(c,X,Y,96,96);c.fillStyle='#dcbb78';c.fillRect(X+6,Y+40,84,48);
    block(c,X+6,Y+26,84,20,20,'#a58f55','#7d6a3b',null);c.strokeStyle='#8c7845';c.lineWidth=1.5;for(let x=X+9;x<X+90;x+=6)line(c,x,Y+6,x,Y+26);
    c.fillStyle='#4a3a22';for(let x=X+10;x<X+90;x+=20)c.fillRect(x,Y+26,3,20);
    c.save();c.translate(X+36,Y+62);c.fillStyle='#7b4a28';ell(c,0,0,13,6);ell(c,13,-3,5,3.5);c.fillStyle='#2b1a0e';c.fillRect(-15,-1,4,2);c.restore();
    c.fillStyle='#e3c457';c.fillRect(X+62,Y+54,18,11);c.fillStyle='#c9a63e';c.fillRect(X+62,Y+63,18,3);c.fillStyle='#6b4a2a';c.fillRect(X+14,Y+74,24,7);c.fillStyle='#4aa3c4';c.fillRect(X+16,Y+75,20,4);
    c.strokeStyle='#6b4423';c.lineWidth=2;c.strokeRect(X+6,Y+44,84,44);c.fillStyle='#5a3a1e';for(let x=X+6;x<=X+90;x+=14){c.fillRect(x-2,Y+84,4,6);c.fillRect(x-2,Y+41,4,5)}flag(c,X+86,Y+44,col.m,T,24)},
  workshop(c,X,Y,col,T){shadow(c,X,Y,96,96);c.fillStyle='#cfa86c';c.fillRect(X+6,Y+40,84,48);
    block(c,X+6,Y+28,58,24,30,'#9a6a3c','#6f4824',null);c.strokeStyle='#7d5530';c.lineWidth=1.2;for(let y=Y+2;y<Y+22;y+=5)line(c,X+6,y,X+64,y);
    c.strokeStyle='#4e3118';c.lineWidth=2;c.strokeRect(X+8,Y+24,54,26);line(c,X+8,Y+24,X+62,Y+50);c.fillStyle='#2b1a0e';c.fillRect(X+28,Y+34,14,16);c.fillStyle=col.m;c.fillRect(X+12,Y+30,8,14);
    for(let i=0;i<3;i++){c.fillStyle='#8a5a2e';c.fillRect(X+68,Y+34+i*8,22,6);c.fillStyle='#d9a86a';circ(c,X+90,Y+37+i*8,3)}
    c.strokeStyle='#5b3a1c';c.lineWidth=2.5;c.beginPath();c.arc(X+24,Y+72,9,0,PI2);c.stroke();line(c,X+15,Y+72,X+33,Y+72);line(c,X+24,Y+63,X+24,Y+81);
    c.strokeStyle='#7a4f27';c.lineWidth=3;line(c,X+44,Y+82,X+82,Y+66);line(c,X+52,Y+82,X+52,Y+64);line(c,X+72,Y+76,X+72,Y+60)},
  tower(c,X,Y,col,T){shadow(c,X,Y,64,64);const cx=X+32,cy=Y+50,rb=18,rt=14,h=62;c.fillStyle=MUD.f;c.beginPath();c.moveTo(cx-rb,cy);c.lineTo(cx-rt,cy-h);c.lineTo(cx+rt,cy-h);c.lineTo(cx+rb,cy);c.closePath();c.fill();ell(c,cx,cy,rb,rb*.4);
    c.fillStyle='rgba(60,30,10,.22)';c.beginPath();c.moveTo(cx+rb*.35,cy+rb*.38);c.lineTo(cx+rt*.35,cy-h);c.lineTo(cx+rt,cy-h);c.lineTo(cx+rb,cy);c.fill();
    c.strokeStyle='rgba(120,75,35,.6)';c.lineWidth=1.5;line(c,cx-rb+1,cy-20,cx+rb-1,cy-20);line(c,cx-rt-2,cy-44,cx+rt+2,cy-44);
    c.fillStyle=MUD.t;ell(c,cx,cy-h,rt+3,(rt+3)*.42);c.fillStyle=MUD.c;for(let k=0;k<7;k++){const a=Math.PI*(.05+k*.15);tri(c,cx+Math.cos(a)*(rt+2),cy-h+Math.sin(a)*(rt+2)*.42,2.6,5)}
    twin(c,cx,cy-30);twin(c,cx-6,cy-12);twin(c,cx+6,cy-48);banner(c,cx-3.5,cy-h+6,col.m);flag(c,cx,cy-h-2,col.m,T,22)}
};
function emb(c,x,y,s,e,fg,bg){if(!e)return;c.save();c.translate(x,y);c.scale(s/10,s/10);c.fillStyle=fg;c.strokeStyle=fg;c.lineCap='round';c.lineJoin='round';c.beginPath();
  const P=a=>{c.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.closePath();c.fill()};
  if(e===1){c.lineWidth=2.4;c.moveTo(0,9);c.quadraticCurveTo(1.5,3,0,-3);c.stroke();c.lineWidth=2.2;for(const a of[-2.7,-2.1,-1,-.4]){c.beginPath();c.moveTo(0,-3);c.quadraticCurveTo(Math.cos(a)*5,Math.sin(a)*5-4,Math.cos(a)*9,Math.sin(a)*9+1);c.stroke()}}
  else if(e===2){c.lineWidth=2.2;for(const s of[1,-1]){c.beginPath();c.moveTo(-7*s,7);c.lineTo(7*s,-7);c.stroke();c.beginPath();c.moveTo(-8*s+3*s,3);c.lineTo(-4*s+3*s,7);c.stroke()}}
  else if(e===3){c.arc(0,0,8.5,0,PI2);c.fill();c.fillStyle=bg;c.beginPath();c.arc(3.6,-1.8,7,0,PI2);c.fill()}
  else if(e===4)P([-10,-3,-3,-1,0,-5,3,-1,10,-3,4,3,1,3,0,9,-1,3,-4,3]);
  else if(e===5)P([-8,8,-7,1,-9,-1,-5,-6,-2,-1,1,-5,4,-1,6,-1,8,-6,10,-5,8,1,6,2,6,8,4,8,4,3,-4,3,-5,8]);
  else if(e===6){const a=[];for(let i=0;i<10;i++){const r=i%2?4:9.5,q=-Math.PI/2+i*Math.PI/5;a.push(Math.cos(q)*r,Math.sin(q)*r)}P(a)}
  c.restore()}
function plaque(c,x,y,col){if(!col.e)return;c.fillStyle='rgba(40,20,8,.35)';ell(c,x,y+1.5,10.5,10.5);c.fillStyle=col.d;circ(c,x,y,10);c.strokeStyle=col.l;c.lineWidth=1.6;c.beginPath();c.arc(x,y,8.6,0,PI2);c.stroke();emb(c,x,y,7,col.e,'#fff4dc',col.d)}
const PLQ={keep:40,wonder:58};
function drawBld(c,b,T){const X=b.tx*TS,Y=b.ty*TS,col=TEAM[b.team],fn=BDRAW[b.type];
  if(b.done){fn(c,X,Y,col,T,b);if(col&&col.e&&PLQ[b.type])plaque(c,X+b.w*TS/2,Y+PLQ[b.type],col);return}
  const top=Y-70,bot=Y+b.h*TS,hh=(bot-top)*Math.max(.12,b.prog);c.save();c.beginPath();c.rect(X-24,bot-hh,b.w*TS+48,hh+6);c.clip();fn(c,X,Y,col,T,b);c.restore();
  c.strokeStyle='rgba(95,60,25,.85)';c.lineWidth=1.5;c.setLineDash([5,4]);c.strokeRect(X+3,Y+3,b.w*TS-6,b.h*TS-6);c.setLineDash([]);
  c.strokeStyle='#7a5532';c.lineWidth=2;const ph=Math.max(12,hh-6);for(const px of[X+5,X+b.w*TS-5])line(c,px,bot-2,px,bot-ph);line(c,X+5,bot-ph*.55,X+b.w*TS-5,bot-ph*.55)}

BDRAW.market=function(c,X,Y,col,T){shadow(c,X,Y,96,96);c.fillStyle='#d6b47a';c.fillRect(X+4,Y+40,88,52);
  block(c,X+8,Y+22,80,18,26,MUD.t,MUD.f,MUD.c);c.fillStyle=MUD.w;for(const ax of[X+20,X+44,X+68]){c.beginPath();c.moveTo(ax,Y+40);c.lineTo(ax,Y+28);c.quadraticCurveTo(ax+4,Y+22,ax+8,Y+28);c.lineTo(ax+8,Y+40);c.fill()}flag(c,X+48,Y-6,col.m,T,16);
  const stall=(sx,sy,g)=>{c.strokeStyle='#6b4423';c.lineWidth=2;line(c,sx+2,sy+26,sx+2,sy+6);line(c,sx+26,sy+26,sx+26,sy+6);c.fillStyle='#8a5a2e';c.fillRect(sx,sy+18,28,8);
    for(let i=0;i<4;i++){c.fillStyle=i%2?'#f3e7cf':col.m;c.beginPath();c.moveTo(sx-2+i*8,sy+8);c.lineTo(sx+6+i*8,sy+8);c.lineTo(sx+7+i*8,sy+1);c.lineTo(sx-1+i*8,sy+1);c.fill()}c.fillStyle='rgba(60,30,10,.25)';c.fillRect(sx-2,sy+8,32,2);
    if(g===0){c.fillStyle='#9a6a3a';ell(c,sx+8,sy+18,6,3.5);ell(c,sx+20,sy+18,6,3.5);c.fillStyle='#6a2f12';for(let i=0;i<5;i++)circ(c,sx+5+i*1.6,sy+16-(i%2),1.4);for(let i=0;i<5;i++)circ(c,sx+17+i*1.6,sy+16-(i%2),1.4)}
    else if(g===1){c.fillStyle='#d9a21f';ell(c,sx+14,sy+17,9,4);c.fillStyle='#f6cf4a';ell(c,sx+13,sy+15,5,2.5)}
    else{c.fillStyle='#b5683a';ell(c,sx+9,sy+15,4.5,5.5);ell(c,sx+19,sy+14,4,6);c.fillStyle='#8a4a26';c.fillRect(sx+7,sy+9,4,2);c.fillRect(sx+17,sy+8,4,2)}};
  stall(X+6,Y+50,0);stall(X+36,Y+58,1);stall(X+64,Y+50,2);c.fillStyle='#c9a66b';ell(c,X+30,Y+86,5,3.5);ell(c,X+62,Y+87,5,3.5)};
function gateOpen(b){for(const e of S.ents.values())if(e.k==='u'&&!e.nav&&e.team<NEU&&S.ally[e.team]===S.ally[b.team]&&Math.abs(e.x-b.x)<42&&Math.abs(e.y-b.y)<42)return true;return false}
BDRAW.wall=function(c,X,Y,col,T,b){const v=b&&wallM?wallM[idx(b.tx,b.ty)]:0,nb=(dx,dy)=>v&&inMap(b.tx+dx,b.ty+dy)&&wallM[idx(b.tx+dx,b.ty+dy)]===v;
  c.fillStyle='rgba(70,40,10,.2)';ell(c,X+17,Y+26,14,5);
  if(!b||nb(1,0))block(c,X+14,Y+13,b?34:18,12,19,MUD.t,MUD.f,MUD.c);if(!b)block(c,X-2,Y+13,18,12,19,MUD.t,MUD.f,MUD.c);
  if(b&&nb(0,1))block(c,X+9,Y+12,14,32,19,MUD.t,MUD.f,null);
  block(c,X+7,Y+12,18,14,24,MUD.t,MUD.f,MUD.c);c.fillStyle=col.m;c.fillRect(X+7,Y+15,18,2.5)};
BDRAW.wtower=function(c,X,Y,col,T,b){const v=b&&wallM?wallM[idx(b.tx,b.ty)]:0,nb=(dx,dy)=>v&&inMap(b.tx+dx,b.ty+dy)&&wallM[idx(b.tx+dx,b.ty+dy)]===v;
  c.fillStyle='rgba(70,40,10,.22)';ell(c,X+17,Y+28,17,6);if(b&&nb(1,0))block(c,X+14,Y+13,34,12,19,MUD.t,MUD.f,MUD.c);if(b&&nb(0,1))block(c,X+9,Y+12,14,32,19,MUD.t,MUD.f,null);
  rtower(c,X+16,Y+26,11,40,col,T);flag(c,X+16,Y-18,col.m,T,14)};
BDRAW.ditch=function(c,X,Y,col){c.fillStyle='rgba(125,88,46,.5)';c.fillRect(X,Y+3,TS,TS-6);c.fillStyle='#4a2f17';c.fillRect(X+2,Y+8,TS-4,TS-15);c.fillStyle='rgba(18,9,2,.5)';c.fillRect(X+2,Y+8,TS-4,5);
  c.strokeStyle='#9a6c3e';c.lineWidth=2.4;c.lineCap='round';for(const sx of[X+6,X+16,X+26])line(c,sx,Y+9,sx+3,Y+2);c.lineCap='butt';c.fillStyle=col.m;c.fillRect(X+2,Y+TS-6,TS-4,2)};
BDRAW.gate=function(c,X,Y,col,T,b){const v=b&&wallM?wallM[idx(b.tx,b.ty)]:0,nb=(dx,dy)=>v&&inMap(b.tx+dx,b.ty+dy)&&wallM[idx(b.tx+dx,b.ty+dy)]===v;
  c.fillStyle='rgba(70,40,10,.2)';ell(c,X+17,Y+27,16,5);if(b&&nb(1,0))block(c,X+14,Y+13,34,12,19,MUD.t,MUD.f,MUD.c);if(b&&nb(0,1))block(c,X+9,Y+12,14,32,19,MUD.t,MUD.f,null);
  block(c,X+2,Y+12,28,14,28,MUD.t,MUD.f,MUD.c);const open=b&&S&&gateOpen(b);c.fillStyle=open?'#2a1a0e':'#7a5532';c.beginPath();c.moveTo(X+9,Y+26);c.lineTo(X+9,Y+12);c.quadraticCurveTo(X+16,Y+3,X+23,Y+12);c.lineTo(X+23,Y+26);c.fill();
  if(!open){c.strokeStyle='#5a3a1e';c.lineWidth=1;for(let x=X+12;x<X+23;x+=4)line(c,x,Y+9,x,Y+26);c.fillStyle='#c9ced6';circ(c,X+19,Y+18,1.2)}else{c.fillStyle='#7a5532';c.fillRect(X+6,Y+12,3,14);c.fillRect(X+23,Y+12,3,14)}
  c.fillStyle=col.m;c.fillRect(X+2,Y+15,28,2.5)};
BDRAW.port=function(c,X,Y,col,T){shadow(c,X,Y,64,64);
  c.fillStyle='#2f86ab';c.fillRect(X+1,Y+50,62,13);c.fillStyle='#4eb0cc';c.fillRect(X+1,Y+50,62,3);c.fillStyle='rgba(255,255,255,.35)';for(let i=0;i<4;i++){const wx=X+6+((i*17+T*9)%54);c.fillRect(wx,Y+57+(i%2)*3,7,1.3)}
  c.fillStyle='#5e3b1c';for(const px of[X+7,X+21,X+37,X+53])c.fillRect(px,Y+48,4,13);
  c.fillStyle='#9a6a3a';c.fillRect(X+3,Y+30,58,20);c.fillStyle='#b8834c';c.fillRect(X+3,Y+30,58,4);c.strokeStyle='rgba(70,40,15,.5)';c.lineWidth=1;for(let x=X+10;x<X+61;x+=7)line(c,x,Y+34,x,Y+50);
  block(c,X+5,Y+18,24,12,15,MUD.t,MUD.f,MUD.c);c.fillStyle=MUD.w;c.fillRect(X+14,Y+22,7,8);flag(c,X+9,Y+3,col.m,T,14);
  c.fillStyle='#8a5a2e';c.fillRect(X+33,Y+33,9,8);c.fillStyle='#6b4423';c.fillRect(X+33,Y+36,9,1.5);c.fillStyle='#c9a66b';ell(c,X+48,Y+38,5,3.6);ell(c,X+54,Y+41,4.5,3.4);
  const b=Math.sin(T*2.2)*1.2,bx=X+40,by=Y+56+b;
  c.fillStyle='#5a3418';c.beginPath();c.moveTo(bx-19,by-7);c.quadraticCurveTo(bx-12,by+4,bx+2,by+4);c.quadraticCurveTo(bx+15,by+3,bx+21,by-9);c.closePath();c.fill();c.fillStyle='#8a5a2e';c.fillRect(bx-18,by-8,38,3);
  c.strokeStyle='#3e2614';c.lineWidth=2;line(c,bx-2,by-7,bx-2,by-40);line(c,bx-16,by-14,bx+8,by-42);
  c.fillStyle='#f3e7cf';c.beginPath();c.moveTo(bx-15,by-15);c.lineTo(bx+7,by-41);c.lineTo(bx+12,by-11);c.closePath();c.fill();
  c.fillStyle=col.m;c.beginPath();c.moveTo(bx-6,by-25);c.lineTo(bx+3,by-36);c.lineTo(bx+6,by-30);c.lineTo(bx-1,by-21);c.closePath();c.fill()};
function star(c,x,y,r){c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r;c.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}c.closePath();c.fill();c.stroke()}
function stars(e){const r=UNITS[e.type].r,y=e.y-r*1.9-(BIG[e.type]?8:0)-9,n=e.lv;ctx.fillStyle='#ffd24a';ctx.strokeStyle='#5a3a10';ctx.lineWidth=1.2;for(let i=0;i<n;i++)star(ctx,e.x+(i-(n-1)/2)*10,y,4.8)}
const SVG_PLAY='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3l12 7-12 7z" fill="currentColor"/></svg>';
const SVG_PAUSE='<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="3" width="4.4" height="14" rx="1.4" fill="currentColor"/><rect x="11.6" y="3" width="4.4" height="14" rx="1.4" fill="currentColor"/></svg>';
const MEDAL=on=>`<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M8 1h6l3 9h-6zM22 1h-6l-3 9h6z" fill="${on?'#a6322a':'#6b5a4a'}"/><circle cx="15" cy="19" r="9.5" fill="${on?'#e9b949':'#7d6c5a'}"/><circle cx="15" cy="19" r="6.5" fill="${on?'#f6d77a':'#8f7f6d'}"/><path d="M15 14.2l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z" fill="${on?'#a8741a':'#6b5a4a'}"/></svg>`;
// ================= units art =================
const SKIN='#b9794a';
function drawUnit(c,u,T){
  const d=UNITS[u.type],col=TEAM[u.team],r=d.r,x=u.x,y=u.y,bob=u.mv?-Math.abs(Math.sin(u.an))*1.6:0;
  if(d.naval){drawShip(c,u,col,r,x,y,T);return}
  c.fillStyle='rgba(70,45,15,.28)';ell(c,x,y+r*.55,r*(BIG[u.type]?1.5:1.05),r*.48);
  if(d.cls==='ani'){drawBeast(c,u,r,x,y);return}
  if(u.type==='rider'||u.type==='scout'){drawRider(c,u,col,r,x,y,bob);return}
  if(u.type==='cata'){drawCata(c,u,col,r,x,y);return}
  if(u.type==='camel'||u.type==='carv'||u.type==='camelA'||u.type==='trader'){drawCamel(c,u,col,r,x,y,bob);return}
  const fx=Math.cos(u.ang),fy=Math.sin(u.ang),by=y-3+bob,back=fy<-.25;
  if(back)weapon(c,u,x,by,fx,fy,r);
  const wk=u.type==='worker';c.fillStyle=wk?'#b5a68a':col.d;ell(c,x,by+1.5,r*.8,r*.72);c.fillStyle=wk?'#f1e9d6':col.m;ell(c,x,by,r*.75,r*.67);
  if(wk){c.fillStyle=col.m;c.fillRect(x-r*.72,by+r*.05,r*1.44,r*.24)}else{c.fillStyle=col.l;c.globalAlpha=.4;ell(c,x-r*.22,by-r*.22,r*.3,r*.2);c.globalAlpha=1}
  const hx=x+fx*1.2,hy=by-r*.62;
  if(wk){c.fillStyle='#f8f6f0';circ(c,hx-fx*1.3,hy-1-fy*1.1,r*.47);c.fillStyle=SKIN;circ(c,hx+fx*2,hy+fy*1.3+1,r*.26);c.strokeStyle='#1d1d1d';c.lineWidth=1.3;c.beginPath();c.ellipse(hx-fx*1.3,hy-1.5-fy*1.1,r*.33,r*.15,0,0,PI2);c.stroke()}
  else if(u.type==='spear'||u.type==='shield'){c.fillStyle=SKIN;circ(c,hx+fx*1.5,hy+fy*1.2+1,r*.3);c.fillStyle='#8a8f96';circ(c,hx-fx*.8,hy-1-fy*.8,r*.42);c.fillStyle='#c9ced6';ell(c,hx-fx*.8-r*.12,hy-r*.22,r*.16,r*.1);c.fillStyle=col.m;c.fillRect(hx-fx*.8-r*.42,hy-1,r*.84,2.2)}
  else if(isHero(u.type)){c.fillStyle=u.type==='heroM'?'#2f9a52':u.type==='heroA'?'#d2382c':'#e9b949';c.fillRect(x-r*.72,by-r*.02,r*1.44,r*.2);c.fillStyle='#f8f6f0';circ(c,hx-fx*1.3,hy-1-fy*1.1,r*.5);c.fillStyle=SKIN;circ(c,hx+fx*2,hy+fy*1.3+1,r*.27);c.strokeStyle='#d9a21f';c.lineWidth=1.8;c.beginPath();c.ellipse(hx-fx*1.3,hy-1.5-fy*1.1,r*.36,r*.16,0,0,PI2);c.stroke()}
  else if(u.type==='healer'){c.fillStyle='#f4f1e8';c.fillRect(x-r*.72,by-r*.05,r*1.44,r*.26);c.fillStyle='#2f8a4a';circ(c,hx-fx*1.2,hy-1-fy*1.1,r*.47);c.fillStyle='#f4f1e8';c.fillRect(hx-fx*1.2-r*.47,hy-2.2-fy*1.1,r*.94,1.8);c.fillStyle=SKIN;circ(c,hx+fx*2,hy+fy*1.3+1,r*.26)}
  else if(u.type==='javelin'){c.fillStyle='#f8f6f0';circ(c,hx-fx*1.2,hy-1-fy*1.1,r*.46);c.fillStyle='#d2382c';for(let i=-1;i<=1;i++)circ(c,hx-fx*1.2+i*2.6,hy-2-fy*1.1,1);c.fillStyle=SKIN;circ(c,hx+fx*2,hy+fy*1.3+1,r*.26)}
  else if(u.type==='slinger'){c.fillStyle='#a8875a';circ(c,hx-fx*1.1,hy-1-fy,r*.44);c.fillStyle='#7a5a36';c.fillRect(hx-fx*1.1-r*.44,hy-2,r*.88,2);c.fillStyle=SKIN;circ(c,hx+fx*2,hy+fy*1.3+1,r*.25)}
  else{c.fillStyle='#6d4c2f';circ(c,hx-fx*1.1,hy-1-fy*1,r*.45);c.fillStyle=SKIN;circ(c,hx+fx*2,hy+fy*1.3+1,r*.25)}
  if(!back)weapon(c,u,x,by,fx,fy,r);
  if(u.hit>0){c.globalAlpha=Math.min(.6,u.hit*5);c.fillStyle='#fff';ell(c,x,by-r*.2,r*.85,r*.95);c.globalAlpha=1}
}
function weapon(c,u,x,y,fx,fy,r){const px=-fy,py=fx,at=u.atk>0?u.atk/.25:0;
  if(u.type==='spear'){const hx=x+px*r*.55,hy=y+py*r*.55,L=r+13+at*6;c.strokeStyle='#6b4423';c.lineWidth=2;line(c,hx-fx*8,hy-fy*8,hx+fx*L,hy+fy*L);c.fillStyle='#d9dde2';c.beginPath();c.moveTo(hx+fx*(L+6),hy+fy*(L+6));c.lineTo(hx+fx*L+px*2.5,hy+fy*L+py*2.5);c.lineTo(hx+fx*L-px*2.5,hy+fy*L-py*2.5);c.fill()}
  else if(u.type==='shield'){const hx=x+px*r*.55,hy=y+py*r*.55,L=r+6+at*5;c.strokeStyle='#6b4423';c.lineWidth=2;line(c,hx-fx*5,hy-fy*5,hx+fx*L,hy+fy*L);c.fillStyle='#d9dde2';circ(c,hx+fx*(L+2),hy+fy*(L+2),2);
    const sx=x+fx*r*.62-px*r*.25,sy=y+fy*r*.45-py*r*.2;c.fillStyle='#5b3a1c';ell(c,sx,sy,r*.66,r*.66);c.fillStyle=TEAM[u.team]?TEAM[u.team].m:'#888';ell(c,sx,sy,r*.52,r*.52);c.fillStyle='#e9d9b0';circ(c,sx,sy,2.6)}
  else if(u.type==='javelin'){const hx=x+px*r*.55,hy=y+py*r*.55-(at>0?0:4),L=r+5+at*12;c.strokeStyle='#8a5a2e';c.lineWidth=1.7;line(c,hx-fx*7,hy-fy*7,hx+fx*L,hy+fy*L);c.fillStyle='#c9ced6';c.beginPath();c.moveTo(hx+fx*(L+5),hy+fy*(L+5));c.lineTo(hx+fx*L+px*2,hy+fy*L+py*2);c.lineTo(hx+fx*L-px*2,hy+fy*L-py*2);c.fill();
    c.strokeStyle='#6b4423';c.lineWidth=1.3;for(let i=0;i<3;i++)line(c,x-px*r*.55-fx*3+i*1.6,y-py*r*.55-fy*3,x-px*r*.55-fx*3+i*1.6,y-py*r*.55-fy*3-11)}
  else if(u.type==='healer'){const hx=x+px*r*.6,hy=y+py*r*.6;c.strokeStyle='#7a5532';c.lineWidth=1.8;line(c,hx,hy+5,hx+fx*2,hy-r-5);c.fillStyle='#4fbf6a';circ(c,hx+fx*2,hy-r-6,2.6);c.fillStyle='#2f8a4a';circ(c,hx+fx*2-2,hy-r-4,1.8);
    const bx=x-px*r*.68,bY=y-py*r*.68+2;c.fillStyle='#c9a66b';ell(c,bx,bY,4.6,4);c.fillStyle='#fff';c.fillRect(bx-2.4,bY-.7,4.8,1.4);c.fillRect(bx-.7,bY-2.4,1.4,4.8);if(u.work){c.globalAlpha=.35+.25*Math.sin((S?S.t:0)*8);c.fillStyle='#86f59a';circ(c,hx+fx*2,hy-r-6,5);c.globalAlpha=1}}
  else if(u.type==='slinger'){const hx=x+px*r*.55,hy=y+py*r*.55-3,a=(S?S.t:0)*(at>0?24:7)+u.id,R=at>0?10:5,sx=hx+Math.cos(a)*R,sy=hy+Math.sin(a)*R*.55-4;c.strokeStyle='#8a6a4a';c.lineWidth=1.2;line(c,hx,hy,sx,sy);c.fillStyle='#7d838a';circ(c,sx,sy,2.4)}
  else if(u.type==='heroA'){const cx=x+fx*r*.75,cy=y+fy*r*.75;c.strokeStyle='#d9a21f';c.lineWidth=2.4;c.beginPath();c.arc(cx,cy,r*.8,u.ang-1.2,u.ang+1.2);c.stroke();c.strokeStyle='#efe3c4';c.lineWidth=.9;const e1=[cx+Math.cos(u.ang-1.2)*r*.8,cy+Math.sin(u.ang-1.2)*r*.8],e2=[cx+Math.cos(u.ang+1.2)*r*.8,cy+Math.sin(u.ang+1.2)*r*.8],pl=at>0?0:3;c.beginPath();c.moveTo(e1[0],e1[1]);c.lineTo(cx-fx*pl,cy-fy*pl);c.lineTo(e2[0],e2[1]);c.stroke()}
  else if(u.type==='heroM'){const hx=x+px*r*.6,hy=y+py*r*.6,sa=u.ang+(at>0?-1+at*2:.5);c.strokeStyle='#eef1f4';c.lineWidth=2.2;c.beginPath();c.moveTo(hx,hy);c.quadraticCurveTo(hx+Math.cos(sa)*r*.5+px*4,hy+Math.sin(sa)*r*.5+py*4,hx+Math.cos(sa)*r*.95,hy+Math.sin(sa)*r*.95);c.stroke();
    c.fillStyle='#8a5a2e';ell(c,x-px*r*.7,y-py*r*.7+3,4.6,4);c.fillStyle='#e9b949';circ(c,x-px*r*.7,y-py*r*.7+1,2)}
  else if(u.type==='archer'){const cx=x+fx*r*.75,cy=y+fy*r*.75;c.strokeStyle='#5a3518';c.lineWidth=2;c.beginPath();c.arc(cx,cy,r*.75,u.ang-1.15,u.ang+1.15);c.stroke();
    const e1=[cx+Math.cos(u.ang-1.15)*r*.75,cy+Math.sin(u.ang-1.15)*r*.75],e2=[cx+Math.cos(u.ang+1.15)*r*.75,cy+Math.sin(u.ang+1.15)*r*.75],pull=at>0?0:3;
    c.strokeStyle='#efe3c4';c.lineWidth=.8;c.beginPath();c.moveTo(e1[0],e1[1]);c.lineTo(cx-fx*pull,cy-fy*pull);c.lineTo(e2[0],e2[1]);c.stroke()}
  else if(u.type==='hero'){const sa=u.ang+(at>0?-1+at*2:.6),hx=x+px*r*.6,hy=y+py*r*.6;c.strokeStyle='#eef1f4';c.lineWidth=2.6;c.beginPath();c.moveTo(hx,hy);c.quadraticCurveTo(hx+Math.cos(sa)*r*.7+px*3,hy+Math.sin(sa)*r*.7+py*3,hx+Math.cos(sa)*r*1.4,hy+Math.sin(sa)*r*1.4);c.stroke();c.fillStyle='#d9a21f';circ(c,hx,hy,2.4)}
  else if(u.type==='worker'){if(u.carry>0){c.fillStyle=u.ct==='gold'?'#e9b949':'#8a4a20';circ(c,x-fx*r*.7,y-fy*r*.7-2,4.6);c.fillStyle=u.ct==='gold'?'#fff0a0':'#b8693a';circ(c,x-fx*r*.7-1,y-fy*r*.7-3.5,1.6)}
    if(u.work){const sw=Math.sin(S.t*14)*.6,a=u.ang+sw;c.strokeStyle='#6b4423';c.lineWidth=1.8;line(c,x+px*r*.5,y+py*r*.5,x+px*r*.5+Math.cos(a)*(r+4),y+py*r*.5+Math.sin(a)*(r+4));c.fillStyle='#7d838a';circ(c,x+px*r*.5+Math.cos(a)*(r+4),y+py*r*.5+Math.sin(a)*(r+4),2.2)}}}
function drawRider(c,u,col,r,x,y,bob){
  const gal=u.mv?Math.sin(u.an*1.4)*2.5:0,sc=u.type==='scout';c.save();c.translate(x,y);c.rotate(u.ang);
  c.strokeStyle='#4a2d18';c.lineWidth=2.4;for(const[a,b]of[[.55,1],[.55,-1],[-.6,1],[-.6,-1]])line(c,r*a,0,r*a+gal*b,r*.62*b);
  c.fillStyle=sc?'#b07a44':'#7b4a28';ell(c,0,0,r*1.1,r*.5);c.fillStyle=sc?'#c8935a':'#93603a';ell(c,-r*.1,-r*.14,r*.78,r*.2);c.fillStyle='#7b4a28';ell(c,r*1.02,0,r*.44,r*.27);c.fillStyle='#5b351c';ell(c,r*1.38,0,r*.22,r*.17);
  c.strokeStyle='#2b1a0e';c.lineWidth=2.5;line(c,r*.45,0,r*1.05,0);c.lineWidth=3;c.beginPath();c.moveTo(-r*1.05,0);c.quadraticCurveTo(-r*1.45,gal,-r*1.7,gal*1.5);c.stroke();
  c.fillStyle=col.m;c.fillRect(-r*.36,-r*.5,r*.72,r);c.fillStyle=col.l;c.fillRect(-r*.36,-r*.5,r*.72,2);c.restore();
  const by=y-7+bob,fx=Math.cos(u.ang),fy=Math.sin(u.ang),px=-fy,py=fx,at=u.atk>0?u.atk/.25:0;
  c.fillStyle=col.d;ell(c,x,by+1.5,r*.48,r*.42);c.fillStyle=col.m;ell(c,x,by,r*.45,r*.4);
  if(sc){c.fillStyle='#f8f6f0';circ(c,x-fx,by-r*.42-fy,r*.34);c.strokeStyle='#1d1d1d';c.lineWidth=1.1;c.beginPath();c.ellipse(x-fx,by-r*.46-fy,r*.25,r*.11,0,0,PI2);c.stroke()}else{c.fillStyle='#b8322a';circ(c,x-fx,by-r*.42-fy,r*.34);c.fillStyle='#f3e8d8';for(const[a,b]of[[-2,-1],[2,-2],[0,1]])circ(c,x-fx+a,by-r*.42-fy+b,.9)}c.fillStyle=SKIN;circ(c,x+fx*2.2,by-r*.4+fy*1.4,r*.2);
  if(sc){const hx=x+px*r*.4,hy=by+py*r*.4;c.strokeStyle='#c9a24a';c.lineWidth=2.4;line(c,hx-fx*2,hy-fy*2,hx+fx*r*.55,hy+fy*r*.55)}else{const sa=u.ang+(at>0?-1+at*2:.5),hx=x+px*r*.45,hy=by+py*r*.45;c.strokeStyle='#dfe3e8';c.lineWidth=2;c.beginPath();c.moveTo(hx,hy);c.quadraticCurveTo(hx+Math.cos(sa)*r*.6+px*2,hy+Math.sin(sa)*r*.6+py*2,hx+Math.cos(sa)*r*1.05,hy+Math.sin(sa)*r*1.05);c.stroke()}
  if(u.hit>0){c.globalAlpha=Math.min(.6,u.hit*5);c.fillStyle='#fff';ell(c,x,y-2,r*1.1,r*.7);c.globalAlpha=1}}
function drawCata(c,u,col,r,x,y){c.save();c.translate(x,y);c.rotate(u.ang);
  c.fillStyle='#3a2716';for(const wx of[-r*.6,r*.55])for(const wy of[-r*.62,r*.62])c.fillRect(wx-4.5,wy-2.6,9,5.2);
  c.fillStyle='#8a5a2e';c.fillRect(-r*.85,-r*.5,r*1.7,r);c.strokeStyle='#6d4420';c.lineWidth=1;for(let i=-2;i<=2;i++)line(c,i*r*.3,-r*.5,i*r*.3,r*.5);
  c.fillStyle=col.m;c.fillRect(-r*.85,-r*.5,r*.36,r);c.fillStyle='#5e3b1c';c.fillRect(-r*.12,-r*.58,5,r*1.16);
  const k=u.atk>0?u.atk/.45:0,ax=-r*1.05+(1-k)*0+k*r*1.5;c.strokeStyle='#4a2e14';c.lineWidth=3.5;line(c,0,0,ax,0);c.fillStyle='#3d2b1a';circ(c,ax,0,4.2);if(u.cd>.5||k>0){}else{c.fillStyle='#8d8173';circ(c,ax,0,2.8)}
  c.restore();if(u.hit>0){c.globalAlpha=Math.min(.6,u.hit*5);c.fillStyle='#fff';ell(c,x,y,r,r*.6);c.globalAlpha=1}}

// ================= resources art =================
function mkPalm(seed){const c=document.createElement('canvas');c.width=64;c.height=72;const g=c.getContext('2d'),R=mulberry(seed);
  g.fillStyle='rgba(70,45,15,.25)';ell(g,42,61,17,6);g.strokeStyle='#7a5532';g.lineWidth=5;g.lineCap='round';g.beginPath();g.moveTo(32,60);g.quadraticCurveTo(29+R()*6,46,32,30);g.stroke();
  g.strokeStyle='#5e3f22';g.lineWidth=1;for(let y=36;y<58;y+=5)line(g,29.5,y,34.5,y+1);
  const fr=[];for(let i=0;i<9;i++)fr.push(i/9*PI2+R()*.3);fr.sort((a,b)=>Math.sin(a)-Math.sin(b));
  fr.forEach((a,i)=>{const L=17+R()*5,cx=32,cy=28,ex=cx+Math.cos(a)*L,ey=cy+Math.sin(a)*L*.62+4,mx=cx+Math.cos(a)*L*.5,my=cy+Math.sin(a)*L*.31-5;
    g.fillStyle=i%2?'#3f7a31':'#4f9138';g.beginPath();g.moveTo(cx,cy);g.quadraticCurveTo(mx+Math.sin(a)*4,my-Math.cos(a)*3,ex,ey);g.quadraticCurveTo(mx-Math.sin(a)*4,my+Math.cos(a)*3,cx,cy);g.fill();
    g.strokeStyle='rgba(210,235,160,.35)';g.lineWidth=1;g.beginPath();g.moveTo(cx,cy);g.quadraticCurveTo(mx,my,ex,ey);g.stroke()});
  g.fillStyle='#5a7f2c';circ(g,32,28,3.5);return c}
const PALMS=[mkPalm(11),mkPalm(23),mkPalm(37)];
const NUG=[[34,46],[60,42],[46,36],[64,58],[30,62],[52,52],[40,56]];
function mkMine(){const c=document.createElement('canvas');c.width=96;c.height=96;const g=c.getContext('2d'),R=mulberry(5);
  g.fillStyle='rgba(70,45,15,.28)';ell(g,54,82,40,12);
  const blob=(cx,cy,rx,ry,col)=>{g.fillStyle=col;g.beginPath();for(let i=0;i<10;i++){const a=i/10*PI2,k=.8+R()*.3;const px=cx+Math.cos(a)*rx*k,py=cy+Math.sin(a)*ry*k;i?g.lineTo(px,py):g.moveTo(px,py)}g.closePath();g.fill()};
  blob(48,60,36,26,'#7c6850');blob(46,54,32,22,'#9c8467');blob(42,47,22,14,'#b9a283');blob(66,62,14,10,'#8f7a5f');blob(28,66,12,9,'#8f7a5f');
  g.strokeStyle='rgba(201,154,42,.8)';g.lineWidth=2;line(g,30,52,40,46);line(g,56,46,66,52);line(g,48,40,52,34);
  g.fillStyle='#241a12';g.beginPath();g.moveTo(38,80);g.lineTo(38,70);g.quadraticCurveTo(48,58,58,70);g.lineTo(58,80);g.fill();
  g.strokeStyle='#6b4423';g.lineWidth=3;line(g,37,81,37,68);line(g,59,81,59,68);line(g,35,68,61,68);return c}
const MINE=mkMine();
function nugget(c,x,y){c.fillStyle='#d9a21f';c.beginPath();c.moveTo(x-4,y+2);c.lineTo(x-2,y-3);c.lineTo(x+3,y-3);c.lineTo(x+4.5,y+2);c.closePath();c.fill();c.fillStyle='#ffe58a';c.fillRect(x-1.5,y-2,2.5,1.6)}
function drawRes(c,r,T){
  if(r.type==='meat'){c.fillStyle='rgba(70,45,15,.25)';ell(c,r.x,r.y+5,12,4);c.fillStyle='#8a3a22';ell(c,r.x,r.y,9.5,5.6);c.fillStyle='#b8563a';ell(c,r.x-2,r.y-1.5,5.5,3);c.strokeStyle='#efe3c4';c.lineWidth=2.4;line(c,r.x+5,r.y-1,r.x+12,r.y-5);c.fillStyle='#efe3c4';circ(c,r.x+12.5,r.y-5.5,2);circ(c,r.x+11,r.y-6.5,1.8);return}
  if(r.type==='food'){c.drawImage(PALMS[r.id%3],r.x-32,r.y+8-60);const n=Math.ceil(r.amt/r.mamt*4);for(let i=0;i<n;i++){const a=i*1.7+r.id;c.fillStyle=i%2?'#b4521b':'#d27a2a';circ(c,r.x+Math.cos(a)*5,r.y-19+Math.sin(a)*3,2.7)}}
  else{c.drawImage(MINE,r.x-48,r.y-56);const n=Math.ceil(r.amt/r.mamt*NUG.length);for(let i=0;i<n;i++)nugget(c,r.x-48+NUG[i][0],r.y-56+NUG[i][1]);
    const s=Math.floor(T*1.5+r.id)%Math.max(1,n),ph=(T*1.5+r.id)%1;if(n){c.fillStyle=`rgba(255,250,220,${Math.sin(ph*Math.PI)})`;const p=NUG[s];const sx=r.x-48+p[0]+2,sy=r.y-56+p[1]-3;c.fillRect(sx-4,sy-.6,8,1.2);c.fillRect(sx-.6,sy-4,1.2,8)}}}

// ================= new art: smithy, camels, upgrade icons =================
BDRAW.smithy=function(c,X,Y,col,T){shadow(c,X,Y,64,64);c.fillStyle='#cfa86c';c.fillRect(X+4,Y+34,56,26);
  c.fillStyle=MUD.f;c.fillRect(X+36,Y-6,9,28);c.fillStyle=MUD.t;c.fillRect(X+35,Y-9,11,4);
  for(let i=0;i<3;i++){const k=(T*.45+i/3)%1;c.fillStyle=`rgba(95,85,75,${.42*(1-k)})`;circ(c,X+40+Math.sin(T*1.3+i)*3+k*7,Y-13-k*24,3+k*6)}
  block(c,X+6,Y+22,40,24,22,MUD.t,MUD.f,MUD.c);
  c.fillStyle='#2a1a10';c.beginPath();c.moveTo(X+15,Y+46);c.lineTo(X+15,Y+35);c.quadraticCurveTo(X+21,Y+29,X+27,Y+35);c.lineTo(X+27,Y+46);c.fill();
  const gl=.6+.4*Math.sin(T*6);c.fillStyle=`rgba(255,${140+gl*70|0},40,${.65+gl*.3})`;ell(c,X+21,Y+43,4.5,2.6);
  c.fillStyle='#55595f';c.fillRect(X+46,Y+48,6,7);c.fillStyle='#71767e';c.fillRect(X+41,Y+44,17,5);c.fillStyle='#8c929a';c.fillRect(X+41,Y+44,17,1.6);
  c.strokeStyle='#6b4423';c.lineWidth=2;line(c,X+33,Y+58,X+41,Y+50);c.fillStyle='#5b5f66';c.fillRect(X+38,Y+46,7,4.5);
  banner(c,X+31,Y+25,col.m)};
function drawCamel(c,u,col,r,x,y,bob){
  const gal=u.mv?Math.sin(u.an*1.1)*2.6:0,cv=u.type==='carv'||u.type==='trader';c.save();c.translate(x,y);c.rotate(u.ang);
  c.strokeStyle='#6e4a26';c.lineWidth=2.6;for(const[a,b]of[[.5,1],[.5,-1],[-.55,1],[-.55,-1]])line(c,r*a,0,r*a+gal*b,r*.66*b);
  c.fillStyle='#c4955a';ell(c,0,0,r*1.12,r*.5);c.fillStyle='#d9ae74';ell(c,-r*.05,0,r*.52,r*.36);
  c.strokeStyle='#c4955a';c.lineWidth=r*.34;c.lineCap='round';line(c,r*.8,0,r*1.42,0);c.lineCap='butt';
  c.fillStyle='#b48550';ell(c,r*1.6,0,r*.34,r*.23);c.fillStyle='#2b1a0e';circ(c,r*1.74,-r*.1,1.1);
  c.strokeStyle='#5a3a1e';c.lineWidth=2;c.beginPath();c.moveTo(-r*1.08,0);c.quadraticCurveTo(-r*1.3,gal*.6,-r*1.48,gal);c.stroke();
  if(cv){c.fillStyle=u.type==='trader'?col.m:'#a6322a';c.fillRect(-r*.52,-r*.64,r*.92,r*1.28);c.fillStyle='#e0b13a';c.fillRect(-r*.52,-r*.64,r*.92,2.6);c.fillRect(-r*.52,r*.64-2.6,r*.92,2.6);
    c.fillStyle='#8a5a2e';ell(c,-r*.06,-r*.74,r*.32,r*.24);ell(c,-r*.06,r*.74,r*.32,r*.24);c.fillStyle='#e9b949';circ(c,-r*.06,0,2.6)}
  else{c.fillStyle=col.m;c.fillRect(-r*.44,-r*.48,r*.8,r*.96);c.fillStyle=col.l;c.fillRect(-r*.44,-r*.48,r*.8,2)}
  c.restore();
  if(!cv){const by=y-9+bob,fx=Math.cos(u.ang),fy=Math.sin(u.ang),px=-fy,py=fx,at=u.atk>0?u.atk/.25:0;
    c.fillStyle=col.d;ell(c,x-fx*2,by+1.5,r*.46,r*.4);c.fillStyle=col.m;ell(c,x-fx*2,by,r*.43,r*.38);
    c.fillStyle='#f8f6f0';circ(c,x-fx*3,by-r*.42-fy,r*.33);c.fillStyle=SKIN;circ(c,x+fx*.4,by-r*.4+fy*1.4,r*.19);c.strokeStyle='#1d1d1d';c.lineWidth=1.2;c.beginPath();c.ellipse(x-fx*3,by-r*.46-fy,r*.24,r*.11,0,0,PI2);c.stroke();
    if(u.type==='camelA'){const cx=x-fx*2+fx*r*.55,cy=by+fy*r*.45;c.strokeStyle='#5a3518';c.lineWidth=2;c.beginPath();c.arc(cx,cy,r*.6,u.ang-1.15,u.ang+1.15);c.stroke();c.strokeStyle='#efe3c4';c.lineWidth=.8;c.beginPath();c.moveTo(cx+Math.cos(u.ang-1.15)*r*.6,cy+Math.sin(u.ang-1.15)*r*.6);c.lineTo(cx-fx*(at>0?0:3),cy-fy*(at>0?0:3));c.lineTo(cx+Math.cos(u.ang+1.15)*r*.6,cy+Math.sin(u.ang+1.15)*r*.6);c.stroke()}
    else{const sa=u.ang+(at>0?-.8+at*1.6:.35),hx=x-fx*2+px*r*.42,hy=by+py*r*.42;c.strokeStyle='#6b4423';c.lineWidth=2;line(c,hx-Math.cos(sa)*6,hy-Math.sin(sa)*6,hx+Math.cos(sa)*r*1.5,hy+Math.sin(sa)*r*1.5);
    c.fillStyle='#d9dde2';circ(c,hx+Math.cos(sa)*r*1.5,hy+Math.sin(sa)*r*1.5,2.2)}}
  if(u.hit>0){c.globalAlpha=Math.min(.6,u.hit*5);c.fillStyle='#fff';ell(c,x,y-2,r*1.1,r*.7);c.globalAlpha=1}}
function drawShip(c,u,col,r,x,y,T){const b=Math.sin((T||0)*2.2+u.id)*1.1,L=r*1.45,Wd=r*.62;
  c.fillStyle='rgba(10,50,80,.28)';ell(c,x+3,y+r*.3,r*1.5,r*.6);
  c.save();c.translate(x,y+b);c.rotate(u.ang);
  if(u.mv){c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1.6;c.beginPath();c.moveTo(-L*.8,-Wd*.7);c.lineTo(-L*1.6,-Wd*1.4);c.moveTo(-L*.8,Wd*.7);c.lineTo(-L*1.6,Wd*1.4);c.stroke()}
  c.fillStyle='#4a2a12';c.beginPath();c.moveTo(L,0);c.quadraticCurveTo(L*.45,-Wd*1.2,-L*.85,-Wd);c.lineTo(-L,0);c.lineTo(-L*.85,Wd);c.quadraticCurveTo(L*.45,Wd*1.2,L,0);c.fill();
  c.fillStyle='#a5733f';c.beginPath();c.moveTo(L*.84,0);c.quadraticCurveTo(L*.4,-Wd*.9,-L*.76,-Wd*.74);c.lineTo(-L*.76,Wd*.74);c.quadraticCurveTo(L*.4,Wd*.9,L*.84,0);c.fill();
  c.strokeStyle='rgba(70,40,15,.45)';c.lineWidth=1;for(let i=-1;i<=1;i++)line(c,-L*.7,i*Wd*.32,L*.55,i*Wd*.22);
  if(u.type==='transport'){c.fillStyle='#7a4a24';c.fillRect(-L*.62,-Wd*.5,L*.42,Wd);c.fillStyle='#c9a66b';ell(c,L*.2,-Wd*.3,4.5,3.4);ell(c,L*.36,Wd*.28,4.5,3.4);
    const n=cargoN(u);for(let i=0;i<Math.min(8,n);i++){c.fillStyle=col.m;circ(c,-L*.5+(i%4)*5.5,-Wd*.2+((i/4)|0)*7,2.6)}}
  else{c.fillStyle=col.m;for(let i=-1;i<=1;i++){circ(c,i*L*.34,-Wd*.8,3.3);circ(c,i*L*.34,Wd*.8,3.3)}c.fillStyle='#e9d9b0';for(let i=-1;i<=1;i++){circ(c,i*L*.34,-Wd*.8,1.2);circ(c,i*L*.34,Wd*.8,1.2)}}
  c.restore();
  const mx=x+Math.cos(u.ang)*r*.15,my=y+b-3,fl=Math.cos(u.ang)>=0?1:-1;c.strokeStyle='#3e2614';c.lineWidth=2.2;line(c,mx,my,mx,my-r*2.1);
  c.fillStyle='#f3e7cf';c.beginPath();c.moveTo(mx-fl*r*.95,my-r*.55);c.lineTo(mx+fl*r*.3,my-r*2.2);c.lineTo(mx+fl*r*.8,my-r*.45);c.closePath();c.fill();
  c.fillStyle=col.m;c.beginPath();c.moveTo(mx-fl*r*.4,my-r*1.05);c.lineTo(mx+fl*r*.1,my-r*1.7);c.lineTo(mx+fl*r*.32,my-r*1.32);c.lineTo(mx-fl*r*.12,my-r*.8);c.closePath();c.fill();
  if(u.hit>0){c.globalAlpha=Math.min(.6,u.hit*5);c.fillStyle='#fff';ell(c,x,y,r*1.4,r*.7);c.globalAlpha=1}}
function drawBeast(c,u,r,x,y){const gal=u.mv?Math.sin(u.an*1.3)*2.4:0,gz=u.type==='gazelle';c.save();c.translate(x,y);c.rotate(u.ang);
  c.strokeStyle=gz?'#7a5230':'#3d3d44';c.lineWidth=1.8;for(const[a,s]of[[.55,1],[.55,-1],[-.5,1],[-.5,-1]])line(c,r*a,0,r*a+gal*s,r*.62*s);
  c.fillStyle=gz?'#c08a4a':'#6d6d76';ell(c,0,0,r*1.05,r*.46);c.fillStyle=gz?'#f1e2c6':'#8e8e98';ell(c,-r*.05,0,r*.72,r*.22);
  c.strokeStyle=gz?'#c08a4a':'#6d6d76';c.lineWidth=r*.3;c.lineCap='round';line(c,r*.75,0,r*1.15,0);c.lineCap='butt';
  c.fillStyle=gz?'#b07a3c':'#5d5d66';ell(c,r*1.28,0,r*.36,r*.25);c.fillStyle='#1d1d1d';circ(c,r*1.55,0,1.3);
  if(gz){c.strokeStyle='#3a2414';c.lineWidth=1.5;line(c,r*1.15,-r*.12,r*.8,-r*.55);line(c,r*1.15,r*.12,r*.8,r*.55)}else{c.fillStyle='#46464e';tri(c,r*1.12,-r*.16,2.6,5);c.save();c.scale(1,-1);tri(c,r*1.12,-r*.16,2.6,5);c.restore()}
  c.strokeStyle=gz?'#7a5230':'#5d5d66';c.lineWidth=gz?1.6:3.2;c.beginPath();c.moveTo(-r,0);c.quadraticCurveTo(-r*1.25,gal*.5,-r*(gz?1.3:1.6),gal);c.stroke();c.restore();
  if(u.hit>0){c.globalAlpha=Math.min(.6,u.hit*5);c.fillStyle='#fff';ell(c,x,y,r*1.1,r*.6);c.globalAlpha=1}}
BDRAW.wonder=function(c,X,Y,col,T){shadow(c,X,Y,128,128);c.fillStyle='#d9b77c';c.fillRect(X+6,Y+56,116,66);
  c.strokeStyle='rgba(150,110,60,.5)';c.lineWidth=1;for(let i=0;i<5;i++)line(c,X+10,Y+66+i*11,X+118,Y+66+i*11);
  rtower(c,X+15,Y+46,12,38,col.m,T);rtower(c,X+113,Y+46,12,38,col.m,T);
  block(c,X+22,Y+48,84,34,40,MUD.t,MUD.f,MUD.c);c.fillStyle='#e9b949';c.fillRect(X+22,Y+70,84,3);
  for(let i=0;i<5;i++)twin(c,X+32+i*16,Y+66);
  const cx=X+64,top=Y-46;c.fillStyle=MUD.f;c.fillRect(cx-13,top,26,98);c.fillStyle='rgba(60,30,10,.22)';c.fillRect(cx+4,top,9,98);
  c.fillStyle=MUD.t;c.fillRect(cx-16,top+30,32,5);c.fillRect(cx-16,top+62,32,5);c.fillStyle='#e9b949';c.fillRect(cx-13,top+35,26,2.5);c.fillRect(cx-13,top+67,26,2.5);
  twin(c,cx,top+52);twin(c,cx,top+84);
  c.fillStyle=MUD.t;c.fillRect(cx-17,top-4,34,7);c.fillStyle='#e9b949';c.beginPath();c.arc(cx,top-4,13,Math.PI,0);c.fill();c.fillStyle='#ffe08a';c.beginPath();c.arc(cx-4,top-9,4,Math.PI,0);c.fill();
  c.strokeStyle='#b8862a';c.lineWidth=2;line(c,cx,top-17,cx,top-28);c.fillStyle='#e9b949';c.beginPath();c.arc(cx+2,top-30,4,.6,5.7);c.fill();
  const gl=.5+.5*Math.sin(T*3);c.fillStyle=`rgba(255,${200+gl*40|0},90,${.55+.4*gl})`;c.fillRect(cx-6,top+8,12,14);c.fillStyle=MUD.w;c.fillRect(cx-1,top+8,2,14);
  c.fillStyle=MUD.w;c.beginPath();c.moveTo(cx-10,Y+82);c.lineTo(cx-10,Y+66);c.quadraticCurveTo(cx,Y+54,cx+10,Y+66);c.lineTo(cx+10,Y+82);c.fill();c.fillStyle='#7a4a24';c.fillRect(cx-7,Y+67,14,15);
  banner(c,X+36,Y+52,col.m);banner(c,X+85,Y+52,col.m);
  block(c,X+6,Y+108,48,6,12,MUD.t,MUD.f,MUD.c);block(c,X+74,Y+108,48,6,12,MUD.t,MUD.f,MUD.c);rtower(c,X+15,Y+116,11,26);rtower(c,X+113,Y+116,11,26);
  c.fillStyle='#2f86ab';ell(c,X+40,Y+96,9,4);ell(c,X+88,Y+96,9,4);c.fillStyle='#5a7f2c';circ(c,X+30,Y+92,5);circ(c,X+98,Y+92,5)};
function upIcon(k){const c=document.createElement('canvas');c.width=c.height=72;const g=c.getContext('2d');g.lineCap='round';g.lineJoin='round';
  if(k==='melee'){for(const s of[1,-1]){g.save();g.translate(36,38);g.rotate(s*.78);g.strokeStyle='#e8ecf0';g.lineWidth=6;line(g,0,-26,0,14);g.strokeStyle='#9aa3ad';g.lineWidth=2;line(g,0,-24,0,12);g.fillStyle='#d9a21f';g.fillRect(-9,13,18,5);g.fillStyle='#6b4423';g.fillRect(-3,18,6,10);g.restore()}}
  else if(k==='ranged'){g.strokeStyle='#7a4a24';g.lineWidth=5;g.beginPath();g.arc(52,36,28,Math.PI*.62,Math.PI*1.38);g.stroke();g.strokeStyle='#efe3c4';g.lineWidth=1.6;line(g,38.5,11,38.5,61);
    g.strokeStyle='#4a3020';g.lineWidth=3;line(g,14,36,56,36);g.fillStyle='#d9dde2';g.beginPath();g.moveTo(8,36);g.lineTo(17,30);g.lineTo(17,42);g.fill();g.fillStyle='#d2382c';g.fillRect(52,32,8,8)}
  else if(k==='armor'){g.fillStyle='#8a5a2e';g.beginPath();g.moveTo(36,8);g.lineTo(60,17);g.quadraticCurveTo(60,48,36,64);g.quadraticCurveTo(12,48,12,17);g.closePath();g.fill();
    g.fillStyle='#c9ced6';g.beginPath();g.moveTo(36,14);g.lineTo(54,21);g.quadraticCurveTo(54,45,36,57);g.quadraticCurveTo(18,45,18,21);g.closePath();g.fill();g.fillStyle='#e9b949';circ(g,36,35,7)}
  else{g.strokeStyle='#6b4423';g.lineWidth=6;line(g,22,60,48,22);g.fillStyle='#8c929a';g.beginPath();g.moveTo(30,14);g.quadraticCurveTo(50,8,64,26);g.quadraticCurveTo(50,18,36,22);g.closePath();g.fill();
    g.fillStyle='#8a3f1c';ell(g,20,44,7,9);g.fillStyle='#c96f3a';ell(g,18,41,2.2,4)}
  return c.toDataURL()}
// ================= terrain =================
function prepTerrain(fast){
  if(terrC.width!==WW||terrC.height!==WH){terrC.width=WW;terrC.height=WH}const g=terrC.getContext('2d'),R=mulberry(S.seed^0x5bd1e995);
  g.fillStyle=(THEMES[S.theme]||THEMES.desert).ground;g.fillRect(0,0,WW,WH);if(!fast){
  for(let i=0;i<170;i++){const x=R()*WW,y=R()*WH,r=50+R()*170,gr=g.createRadialGradient(x,y,0,x,y,r),l=R()<.5;gr.addColorStop(0,l?'rgba(250,230,185,.38)':'rgba(196,150,90,.22)');gr.addColorStop(1,'rgba(226,195,135,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r)}
  g.lineCap='round';
  for(let i=0;i<1500;i++){const x=R()*WW,y=R()*WH,w=14+R()*26,b=3+R()*4;g.lineWidth=1.4;g.strokeStyle='rgba(185,140,85,.3)';g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+w/2,y-b,x+w,y);g.stroke();g.strokeStyle='rgba(255,242,210,.34)';g.beginPath();g.moveTo(x,y+2);g.quadraticCurveTo(x+w/2,y-b+2,x+w,y+2);g.stroke()}
  for(let i=0;i<2400;i++){g.fillStyle=R()<.5?'rgba(150,110,70,.38)':'rgba(120,90,60,.28)';circ(g,R()*WW,R()*WH,.8+R()*1.4)}}
  const layer=(test,r,col)=>{g.fillStyle=col;for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)if(test(terr[idx(x,y)]))circ(g,(x+.5)*TS,(y+.5)*TS,r)};
  layer(t=>t===4,25,'rgba(150,115,70,.3)');layer(t=>t===4,21,'#c29a68');
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)if(terr[idx(x,y)]===4)for(let k=0;k<3;k++){g.fillStyle=k%2?'#9a8a78':'#d8c8a8';ell(g,(x+.15+R()*.7)*TS,(y+.15+R()*.7)*TS,2.2+R()*2,1.6+R()*1.2)}
  layer(t=>t===3||t===1,27,'rgba(165,168,85,.5)');layer(t=>t===3||t===1,21,'#a2ad5c');layer(t=>t===1,25,'#cbb37b');layer(t=>t===1,21,'#2a7593');layer(t=>t===1,17,'#3592b4');layer(t=>t===1,11,'#4eb0cc');
  const deep=k=>{const o=new Uint8Array(MW*MH);for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){if(terr[idx(x,y)]!==1)continue;let ok=1;for(let j=-k;j<=k&&ok;j++)for(let i=-k;i<=k;i++){const xx=x+i,yy=y+j;if(inMap(xx,yy)&&terr[idx(xx,yy)]!==1){ok=0;break}}o[idx(x,y)]=ok}return o};
  for(const[k,col]of[[2,'#3f9fc3'],[4,'#3189b0'],[6,'#287aa2']]){const dp=deep(k);g.fillStyle=col;for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)if(dp[idx(x,y)])circ(g,(x+.5)*TS,(y+.5)*TS,23)}
  g.strokeStyle='#6f8f3a';g.lineWidth=1.3;for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)if(terr[idx(x,y)]===3)for(let k=0;k<4;k++){const px=(x+R())*TS,py=(y+R())*TS;line(g,px,py,px-2,py-5);line(g,px,py,px+2,py-5)}
  g.fillStyle='rgba(255,255,255,.25)';for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)if(terr[idx(x,y)]===1&&R()<.4)ell(g,(x+R())*TS,(y+R())*TS,6,1.5);
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)if(terr[idx(x,y)]===2){boulder(g,(x+.35+R()*.3)*TS,(y+.4+R()*.3)*TS,13+R()*5,R);if(R()<.6)boulder(g,(x+R())*TS,(y+R())*TS,7+R()*4,R)}
}
function boulder(g,x,y,r,R){const pts=[];for(let i=0;i<7;i++){const a=i/7*PI2,k=.75+R()*.35;pts.push([x+Math.cos(a)*r*k,y+Math.sin(a)*r*k*.82])}
  g.fillStyle='rgba(70,45,15,.28)';ell(g,x+4,y+r*.62,r*1.05,r*.42);g.fillStyle='#8c7356';g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fill();
  g.save();g.clip();g.fillStyle='#ae9574';ell(g,x-r*.25,y-r*.32,r*.8,r*.55);g.fillStyle='#6e5840';ell(g,x+r*.4,y+r*.6,r*.95,r*.42);g.restore()}
function prepMini(){const g=miniBase.getContext('2d'),im=g.createImageData(MW,MH),C={0:[217,183,124],1:[60,151,184],2:[130,108,80],3:[150,166,86],4:[184,146,100]};for(let i=0;i<MW*MH;i++){const c=C[terr[i]];im.data[i*4]=c[0];im.data[i*4+1]=c[1];im.data[i*4+2]=c[2];im.data[i*4+3]=255}g.putImageData(im,0,0)}

// ================= effects =================
const FXD={ring:.5,slash:.22,dust:.7,death:.9,rubble:1.4,cry:.9,coin:1.4,heal:.9,ping:2.4,flood:1.2};
function addFx(k,x,y,o){FX.push(Object.assign({k,x,y,t:0,d:FXD[k]||.5},o));if(FX.length>180)FX.shift()}
function updFx(dt){for(let i=FX.length-1;i>=0;i--){const f=FX[i];f.t+=dt/f.d;if(f.t>=1)FX.splice(i,1)}}
function drawFx(){for(const f of FX){const a=1-f.t;
  if(f.k==='ring'){ctx.globalAlpha=a;ctx.strokeStyle=f.c||'#9fe08a';ctx.lineWidth=2.5;const r=6+f.t*16;ctx.beginPath();ctx.ellipse(f.x,f.y,r,r*.5,0,0,PI2);ctx.stroke()}
  else if(f.k==='slash'){ctx.globalAlpha=a;ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(f.x,f.y,7,-.8+f.t*2,.8+f.t*2);ctx.stroke()}
  else if(f.k==='dust'||f.k==='rubble'){const n=f.k==='rubble'?10:6,R=f.k==='rubble'?(f.s||2)*15:13;for(let i=0;i<n;i++){const an=i/n*PI2+f.x;ctx.globalAlpha=a*.6;ctx.fillStyle=i%2?'#c8a774':'#a88656';circ(ctx,f.x+Math.cos(an)*R*f.t,f.y+Math.sin(an)*R*f.t*.6-f.t*10,(4+f.t*8)*(f.k==='rubble'?1.6:1))}}
  else if(f.k==='cry'){ctx.globalAlpha=a*.85;ctx.strokeStyle='#ffd24a';ctx.lineWidth=4;const r=20+f.t*7*TS;ctx.beginPath();ctx.ellipse(f.x,f.y,r,r*.55,0,0,PI2);ctx.stroke()}
  else if(f.k==='coin'){ctx.globalAlpha=Math.min(1,a*2);ctx.font='800 16px Tajawal,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.direction='ltr';const y=f.y-f.t*28;ctx.fillStyle='#3a2414';ctx.fillText('+'+f.v,f.x+1,y+1);ctx.fillStyle='#ffd24a';ctx.fillText('+'+f.v,f.x,y);ctx.direction='inherit'}
  else if(f.k==='ping'){for(let i=0;i<3;i++){const q=(f.t*3-i*.35);if(q<0||q>1)continue;ctx.globalAlpha=(1-q)*.95;ctx.strokeStyle=f.c;ctx.lineWidth=3.5;const r=8+q*46;ctx.beginPath();ctx.ellipse(f.x,f.y,r,r*.55,0,0,PI2);ctx.stroke()}
    ctx.globalAlpha=Math.min(1,a*3);ctx.fillStyle=f.c;ctx.beginPath();ctx.moveTo(f.x,f.y);ctx.lineTo(f.x-9,f.y-22);ctx.quadraticCurveTo(f.x,f.y-36,f.x+9,f.y-22);ctx.closePath();ctx.fill();ctx.fillStyle='#2a1a0e';ctx.fillRect(f.x-1.6,f.y-28,3.2,8);ctx.fillRect(f.x-1.6,f.y-18,3.2,3)}
  else if(f.k==='heal'){ctx.globalAlpha=Math.min(1,a*1.7);const y=f.y-6-f.t*18;ctx.fillStyle='#1d5e2c';ctx.fillRect(f.x-4.5,y-.5,9,3);ctx.fillRect(f.x-1.5,y-3.5,3,9);ctx.fillStyle='#86f59a';ctx.fillRect(f.x-4.5,y-1.5,9,3);ctx.fillRect(f.x-1.5,y-4.5,3,9)}
  else if(f.k==='death'){ctx.globalAlpha=a*.8;ctx.fillStyle=TEAM[f.team]?TEAM[f.team].d:'#555';ell(ctx,f.x,f.y+2,8,3.5);ctx.globalAlpha=a*.5;ctx.fillStyle='#bba582';circ(ctx,f.x,f.y-f.t*12,4+f.t*7)}}
  ctx.globalAlpha=1}
function drawProj(){for(const p of S.proj){if(p.t<0)continue;const x=p.sx+(p.tx-p.sx)*p.t,y0=p.sy+(p.ty-p.sy)*p.t,D=Math.hypot(p.tx-p.sx,p.ty-p.sy),A=p.k==='stone'?Math.min(90,D*.35):Math.min(28,D*.12),y=y0-Math.sin(Math.PI*p.t)*A;
  if(!friendly(p.team)&&!vis[idx(clamp(tl(x),0,MW-1),clamp(tl(y0),0,MH-1))])continue;
  if(p.k==='arrow'||p.k==='jav'){const ang=Math.atan2((p.ty-p.sy)-Math.cos(Math.PI*p.t)*Math.PI*A,p.tx-p.sx),cx=Math.cos(ang),cy=Math.sin(ang),k=p.k==='jav'?1.6:1;ctx.strokeStyle=p.k==='jav'?'#7a4a24':'#3b2817';ctx.lineWidth=1.6;line(ctx,x-cx*8*k,y-cy*8*k,x+cx*4*k,y+cy*4*k);ctx.strokeStyle=p.k==='jav'?'#c9ced6':'#f3efe6';ctx.lineWidth=1.2;if(p.k==='jav')line(ctx,x+cx*2*k,y+cy*2*k,x+cx*4*k,y+cy*4*k);else line(ctx,x-cx*8,y-cy*8,x-cx*5,y-cy*5)}
  else if(p.k==='sling'){ctx.fillStyle='#6f6253';circ(ctx,x,y,2.6)}
  else{ctx.fillStyle='rgba(60,40,15,.25)';ell(ctx,x,y0+4,5,2.2);ctx.fillStyle='#6f6253';circ(ctx,x,y,5);ctx.fillStyle='#958877';circ(ctx,x-1.5,y-1.5,2)}}}
// ================= render =================
const depth=e=>e.k==='u'?e.y:e.k==='b'?(BLDS[e.type].soft?-1e6+e.ty*TS:(e.ty+e.h)*TS-4):e.type==='food'?e.y+8:(e.ty+e.h)*TS-6;
function corners(x,y,w,h){const L=10;ctx.beginPath();for(const[cx,cy,sx,sy]of[[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]]){ctx.moveTo(cx+sx*L,cy);ctx.lineTo(cx,cy);ctx.lineTo(cx,cy+sy*L)}ctx.stroke()}
const BIG={rider:1,camel:1,carv:1,camelA:1,warship:1,transport:1};
function bar(e){const f=Math.max(0,e.hp/e.mhp);let x,y,w;if(e.k==='u'){const r=UNITS[e.type].r;w=Math.max(18,r*2.4);x=e.x-w/2;y=e.y-r*1.9-(BIG[e.type]?8:0)}else{w=e.w*TS*.7;x=e.x-w/2;y=e.ty*TS-(e.type==='tower'?44:e.type==='keep'?26:e.type==='wonder'?58:12)}
  ctx.fillStyle='rgba(20,12,6,.75)';ctx.fillRect(x-1,y-1,w+2,5);ctx.fillStyle=f>.6?'#6fd05a':f>.3?'#f2c43a':'#ef5a43';ctx.fillRect(x,y,w*f,3)}
const MINI_C=['#6aa6ff','#ff4d3d','#46d070','#b77bff'];MINI_C[GZ]='#d8b483';MINI_C[WF]='#45454d';
const nightC=document.createElement('canvas'),nightX=nightC.getContext('2d');
function drawNight(ni,T){const w=cv.width,h=cv.height;if(nightC.width!==w||nightC.height!==h){nightC.width=w;nightC.height=h}const g=nightX,z=cam.z*DPR,L=[];
  g.globalCompositeOperation='source-over';g.clearRect(0,0,w,h);g.fillStyle=`rgba(10,16,46,${.52*ni})`;g.fillRect(0,0,w,h);g.globalCompositeOperation='destination-out';
  for(const e of S.ents.values()){let r=0;if(e.k==='b'&&e.done&&LIGHT[e.type])r=(e.type==='wonder'?7:e.type==='keep'?6:4.6)*TS;else if(e.k==='u'&&(isHero(e.type)||e.nav))r=2.3*TS;else if(e.k==='b'&&e.done&&friendly(e.team))r=2*TS;
    if(!r||!seenE(e))continue;const sx=(e.x-cam.x)*z,sy=(e.y-cam.y)*z,R=r*z*(1+.035*Math.sin(T*7+e.id));if(sx<-R||sy<-R||sx>w+R||sy>h+R)continue;
    const gr=g.createRadialGradient(sx,sy,0,sx,sy,R);gr.addColorStop(0,'rgba(0,0,0,1)');gr.addColorStop(.55,'rgba(0,0,0,.8)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(sx-R,sy-R,2*R,2*R);if(e.k==='b'&&LIGHT[e.type])L.push([sx,sy,R])}
  ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(nightC,0,0);ctx.globalCompositeOperation='lighter';
  for(const[sx,sy,R]of L){const r=R*.5,gr=ctx.createRadialGradient(sx,sy,0,sx,sy,r);gr.addColorStop(0,`rgba(255,150,60,${.2*ni})`);gr.addColorStop(1,'rgba(255,150,60,0)');ctx.fillStyle=gr;ctx.fillRect(sx-r,sy-r,2*r,2*r)}
  ctx.globalCompositeOperation='source-over';ctx.setTransform(DPR,0,0,DPR,0,0)}
let gesture=null;
function render(T){
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#3a2816';ctx.fillRect(0,0,W,H);if(!S)return;
  const z=cam.z;ctx.setTransform(DPR*z,0,0,DPR*z,-cam.x*DPR*z,-cam.y*DPR*z);
  const vx0=cam.x,vy0=cam.y,vx1=cam.x+W/z,vy1=cam.y+H/z,sx0=Math.max(0,vx0),sy0=Math.max(0,vy0),sx1=Math.min(WW,vx1),sy1=Math.min(WH,vy1);
  if(sx1>sx0&&sy1>sy0)ctx.drawImage(terrC,sx0,sy0,sx1-sx0,sy1-sy0,sx0,sy0,sx1-sx0,sy1-sy0);
  drawFlood(T);
  ctx.lineWidth=2;
  for(const id of sel){const e=S.ents.get(id);if(!e)continue;ctx.strokeStyle=e.team<0?'#fff3c4':e.team===ME?'#cfe4ff':e.team===NEU?'#ffe37a':friendly(e.team)?'#b8f0c0':'#ff7a6a';
    if(e.k==='u'){const r=UNITS[e.type].r*(BIG[e.type]?1.3:1);ctx.beginPath();ctx.ellipse(e.x,e.y+r*.45,r*1.25,r*.6,0,0,PI2);ctx.stroke()}else corners(e.tx*TS-2,e.ty*TS-2,e.w*TS+4,e.h*TS+4)}
  if(placing){for(const[x,y]of placeTiles()){const ok=inMap(x,y)&&placeOk(x,y);ctx.fillStyle=ok?'rgba(80,200,90,.38)':'rgba(230,60,50,.45)';ctx.fillRect(x*TS+1,y*TS+1,TS-2,TS-2)}}
  const L=[],m=110;
  for(const e of S.ents.values()){if(e.x<vx0-m||e.x>vx1+m||e.y<vy0-m||e.y>vy1+m*1.6)continue;if(!seenE(e))continue;L.push(e)}
  for(const e of L)if(e.k==='u'){const r=UNITS[e.type].r*(BIG[e.type]?1.3:1);
    if(e.buff>S.t){ctx.fillStyle=`rgba(255,205,70,${.3+.12*Math.sin(T*8)})`;ell(ctx,e.x,e.y+r*.4,r*1.5,r*.75)}
    if(isHero(e.type)){ctx.strokeStyle='rgba(233,185,73,.9)';ctx.lineWidth=1.5;ctx.setLineDash([3,3]);ctx.beginPath();ctx.ellipse(e.x,e.y+r*.45,r*1.45,r*.7,0,0,PI2);ctx.stroke();ctx.setLineDash([])}}
  L.sort((a,b)=>depth(a)-depth(b));
  for(const e of L){if(e.k==='u')drawUnit(ctx,e,T);else if(e.k==='b')drawBld(ctx,e,T);else drawRes(ctx,e,T)}
  if(placing){ctx.save();ctx.globalAlpha=.6;if(LINE[placing.type])for(const[x,y]of placeTiles()){if(inMap(x,y)&&placeOk(x,y))BDRAW[placing.type](ctx,x*TS,y*TS,TEAM[ME],T)}else BDRAW[placing.type](ctx,placing.tx*TS,placing.ty*TS,TEAM[ME],T);ctx.restore()}
  for(const id of sel){const e=S.ents.get(id);if(!e||e.team!==ME)continue;
    if(e.k==='b'&&e.rally){const r=e.rally;ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=1.5;ctx.setLineDash([6,6]);line(ctx,e.x,e.y,r.x,r.y);ctx.setLineDash([]);flag(ctx,r.x,r.y,TEAM[ME].m,T,16)}
    if(e.k==='u'&&e.type==='worker'&&e.bq&&e.bq.length){const ch=[e.st==='build'?S.ents.get(e.bid):null,...e.bq.map(i=>S.ents.get(i))].filter(Boolean);
      ctx.strokeStyle='rgba(255,224,138,.85)';ctx.lineWidth=2;ctx.setLineDash([4,6]);ctx.beginPath();ctx.moveTo(e.x,e.y);for(const b of ch)ctx.lineTo(b.x,b.y);ctx.stroke();ctx.setLineDash([]);
      ch.forEach((b,i)=>{ctx.fillStyle='#e9b949';circ(ctx,b.x,b.y,11);ctx.fillStyle='#2a1a0e';ctx.font='800 14px Tajawal,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(i+1),b.x,b.y+1)})}}
  drawProj();drawFx();
  ctx.imageSmoothingEnabled=true;if(!RP&&!ED)ctx.drawImage(fogC,0,0,WW,WH);
  if(ED){ctx.strokeStyle='rgba(255,236,190,.8)';ctx.lineWidth=2.5;ctx.setLineDash([8,8]);for(const c of edBases()){ctx.beginPath();ctx.arc(c[0]*TS,c[1]*TS,5.5*TS,0,PI2);ctx.stroke()}ctx.setLineDash([])}
  for(const e of L)if(e.k!=='r'&&(e.hp<e.mhp||sel.has(e.id)))bar(e);
  for(const e of L)if(e.lv)stars(e);
  const cp=S.camp;if(cp&&cp.dest&&!RP){const[dx,dy]=cp.dest;ctx.strokeStyle=`rgba(255,215,90,${.55+.3*Math.sin(T*3)})`;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(dx,dy,44,22,0,0,PI2);ctx.stroke();flag(ctx,dx,dy,'#e9b949',T,34);
    if(!cp.esc&&cp.src){const sx=(cp.src[0]+.5)*TS,sy=(cp.src[1]+.5)*TS;ctx.setLineDash([6,6]);ctx.beginPath();ctx.ellipse(sx,sy,40,20,0,0,PI2);ctx.stroke();ctx.setLineDash([])}}
  const tg=tutTarget();if(tg){const y0=tg.k==='u'?tg.y-UNITS[tg.type].r*2.4:tg.k==='b'?tg.ty*TS-30:tg.y-(tg.type==='food'?44:30),b=Math.abs(Math.sin(T*3.2))*10;
    ctx.fillStyle='#ffe08a';ctx.strokeStyle='#3a2414';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(tg.x,y0-b);ctx.lineTo(tg.x-11,y0-16-b);ctx.lineTo(tg.x-4,y0-16-b);ctx.lineTo(tg.x-4,y0-30-b);ctx.lineTo(tg.x+4,y0-30-b);ctx.lineTo(tg.x+4,y0-16-b);ctx.lineTo(tg.x+11,y0-16-b);ctx.closePath();ctx.stroke();ctx.fill()}
  ctx.setTransform(DPR,0,0,DPR,0,0);
  drawSeason();const ni=nightI();if(ni>0)drawNight(ni,T);
  const si=stormI();if(si>0){ctx.fillStyle=`rgba(186,128,62,${.5*si})`;ctx.fillRect(0,0,W,H);
    for(let i=0;i<7;i++){const R=Math.max(W,H)*(.35+.08*(i%3)),x=((i*311+T*(70+i*13))%(W+2*R))-R,y=(i*173)%H,g=ctx.createRadialGradient(x,y,0,x,y,R);g.addColorStop(0,`rgba(214,160,92,${.5*si})`);g.addColorStop(1,'rgba(214,160,92,0)');ctx.fillStyle=g;ctx.fillRect(x-R,y-R,2*R,2*R)}
    ctx.strokeStyle=`rgba(255,236,200,${.75*si})`;ctx.lineWidth=2;ctx.lineCap='round';ctx.beginPath();
    for(let i=0;i<90;i++){const sp=300+(i*53%220),x=((i*137.5+T*sp)%(W+240))-120,y=((i*89.3)%(H+40))-20+Math.sin(T*.8+i)*24;ctx.moveTo(x,y);ctx.lineTo(x-26-(i%5)*8,y+5)}ctx.stroke();ctx.lineCap='butt'}
  const g=gesture;if(g&&g.type==='box'){const x=Math.min(g.sx,g.x2),y=Math.min(g.sy,g.y2),w=Math.abs(g.x2-g.sx),h=Math.abs(g.y2-g.sy);ctx.fillStyle='rgba(170,210,255,.15)';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#cfe4ff';ctx.lineWidth=1.5;ctx.strokeRect(x,y,w,h)}
}
function drawMini(){
  const s=mini.width;if(!s||!S)return;mctx.imageSmoothingEnabled=false;mctx.drawImage(miniBase,0,0,s,s);const k=s/WW;
  for(const e of S.ents.values())if(e.k==='r'&&e.type!=='meat'&&S.explored[idx(e.tx,e.ty)]){mctx.fillStyle=e.type==='gold'?'#f4c542':'#2f6b28';mctx.fillRect(e.tx*TS*k,e.ty*TS*k,Math.max(2,e.w*TS*k),Math.max(2,e.h*TS*k))}
  mctx.imageSmoothingEnabled=true;if(!RP&&!ED)mctx.drawImage(fogC,0,0,s,s);
  for(const e of S.ents.values()){if(e.team<0||(!seenE(e)&&e.team!==NEU)||(e.team===GZ&&!RP))continue;mctx.fillStyle=e.team===NEU?'#ffe37a':MINI_C[e.team];
    if(e.k==='b')mctx.fillRect(e.tx*TS*k,e.ty*TS*k,Math.max(3,e.w*TS*k),Math.max(3,e.h*TS*k));else{const r=Math.max(1.5,s/(e.team===NEU?50:70));mctx.fillRect(e.x*k-r,e.y*k-r,r*2,r*2)}}
  if(S.camp&&S.camp.dest&&!RP){const q=Math.max(5,s/26);mctx.fillStyle='#ffd24a';mctx.strokeStyle='#2a1a0e';mctx.lineWidth=1.5;mctx.fillRect(S.camp.dest[0]*k-q/2,S.camp.dest[1]*k-q/2,q,q);mctx.strokeRect(S.camp.dest[0]*k-q/2,S.camp.dest[1]*k-q/2,q,q)}
  const si=stormI();if(si>0){mctx.fillStyle=`rgba(208,164,98,${.4*si})`;mctx.fillRect(0,0,s,s)}
  const ni=nightI();if(ni>0){mctx.fillStyle=`rgba(10,16,46,${.3*ni})`;mctx.fillRect(0,0,s,s)}
  const now=performance.now();for(let i=PINGS.length-1;i>=0;i--){const p=PINGS[i],q=(now-p.t)/5000;if(q>1){PINGS.splice(i,1);continue}const r=Math.max(4,s/24)*(1+((now-p.t)/600)%1);mctx.globalAlpha=1-q;mctx.strokeStyle=p.c;mctx.lineWidth=2.5;mctx.beginPath();mctx.arc(p.x*k,p.y*k,r,0,PI2);mctx.stroke();mctx.fillStyle=p.c;mctx.beginPath();mctx.arc(p.x*k,p.y*k,Math.max(2.5,s/50),0,PI2);mctx.fill()}mctx.globalAlpha=1;
  mctx.strokeStyle='#fff';mctx.lineWidth=Math.max(1,s/110);mctx.strokeRect(cam.x*k,cam.y*k,W/cam.z*k,H/cam.z*k)}

// ================= camera =================
const ZMAX=2.2,ZMIN=()=>Math.max(.42,Math.min(W,H)/(WW*.75));
function clampCam(){const vw=W/cam.z,vh=H/cam.z,m=120;cam.x=clamp(cam.x,-m,Math.max(-m,WW-vw+m));cam.y=clamp(cam.y,-m-60/cam.z,Math.max(-m,WH-vh+m+170/cam.z))}
function centerOn(x,y){cam.x=x-W/2/cam.z;cam.y=y-(H/2-48)/cam.z;clampCam()}
function zoomAt(sx,sy,nz){nz=clamp(nz,ZMIN(),ZMAX);const wx=cam.x+sx/cam.z,wy=cam.y+sy/cam.z;cam.z=nz;cam.x=wx-sx/nz;cam.y=wy-sy/nz;clampCam()}
const onScreen=(x,y)=>x>cam.x-40&&x<cam.x+W/cam.z+40&&y>cam.y-40&&y<cam.y+H/cam.z+40;
function resize(){DPR=Math.min(2,window.devicePixelRatio||1);W=cv.clientWidth;H=cv.clientHeight;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);const r=mini.getBoundingClientRect();mini.width=Math.round(r.width*DPR);mini.height=Math.round(r.height*DPR);if(S){cam.z=clamp(cam.z,ZMIN(),ZMAX);clampCam()}}
// ================= UI =================
const el={rFood:$('#rFood'),rGold:$('#rGold'),rPop:$('#rPop'),popBox:$('#popBox'),nIdle:$('#nIdle'),pName:$('#pName'),pInfo:$('#pInfo'),pRow:$('#pRow'),pTip:$('#pTip'),toasts:$('#toasts'),groups:$('#groups'),coach:$('#coach'),cText:$('#cText'),cStep:$('#cStep'),cOk:$('#cOk'),netBar:$('#netBar'),obj:$('#obj'),rpBar:$('#rpBar'),rpPlay:$('#rpPlay'),rpSeek:$('#rpSeek'),rpTime:$('#rpTime'),rpSpd:$('#rpSpd')};
const ICON={};
const SVG_STOP='<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="4" width="12" height="12" rx="2.5" fill="currentColor"/></svg>';
const SVG_BACK='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10l6-6v3.6h8v4.8H9V16z" fill="currentColor"/></svg>';
const SVG_OK='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10.5l4.5 4.5L17 5.5" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SVG_LINE='<svg viewBox="0 0 20 20" aria-hidden="true"><g fill="currentColor"><circle cx="3.5" cy="7" r="2.2"/><circle cx="10" cy="7" r="2.2"/><circle cx="16.5" cy="7" r="2.2"/><circle cx="6.7" cy="14" r="2.2"/><circle cx="13.3" cy="14" r="2.2"/></g></svg>';
const SVG_EYE='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1.5 10s3.2-5.5 8.5-5.5S18.5 10 18.5 10s-3.2 5.5-8.5 5.5S1.5 10 1.5 10z" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="10" cy="10" r="2.7" fill="currentColor"/></svg>';
const SVG_TRADE='<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="5" cy="10" r="2.6" fill="currentColor"/><circle cx="15" cy="10" r="2.6" fill="currentColor"/><path d="M7.5 8.2h5M12.5 11.8h-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const SVG_PATROL='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7h10l-3-3M16 13H6l3 3" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SVG_GUARD='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2l7 3v5c0 4-3 7-7 8-4-1-7-4-7-8V5z" fill="currentColor"/></svg>';
const SVG_UNLOAD='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 12h16l-2.5 5h-11z" fill="currentColor"/><path d="M10 2v7M6.5 5.5L10 9l3.5-3.5" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SVG_RAIN='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 2l3 9M9 2l3 9M14 2l3 9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M5 14l2 4 2-4M11 14l2 4 2-4" fill="currentColor"/></svg>';
const SVG_COIN='<svg viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="14" rx="7" ry="3.2" fill="currentColor"/><ellipse cx="10" cy="10" rx="7" ry="3.2" fill="currentColor" opacity=".8"/><ellipse cx="10" cy="6" rx="7" ry="3.2" fill="currentColor"/></svg>';
const SVG_CRY='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 8h3l6-4v12l-6-4H2z" fill="currentColor"/><path d="M14 6.5c1.5 1 1.5 6 0 7M16.5 4.5c2.6 2 2.6 9 0 11" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>';
let ICONK='';
function makeIcons(){ICONK=TEAM[ME].m;
  for(const t of UT){const c=document.createElement('canvas');c.width=c.height=72;const g=c.getContext('2d'),nv=UNITS[t].naval,r=UNITS[t].r,s=(nv?15:BIG[t]?20:24)/r;g.translate(nv?36:BIG[t]?32:36,nv?50:46);g.scale(s,s);
    drawUnit(g,{id:1,type:t,team:t==='carv'?NEU:t==='gazelle'?GZ:t==='wolf'?WF:ME,x:0,y:0,ang:nv?.2:.55,hp:1,mhp:1,mv:false,an:0,carry:0,hit:0,atk:0,cd:1,ct:'',work:false,buff:0},0);ICON[t]=c.toDataURL()}
  for(const t of BT){const d=BLDS[t],c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),s=86/(d.h*TS+(t==='wonder'?84:64));g.setTransform(s,0,0,s,48-d.w*TS*s/2,92-d.h*TS*s);BDRAW[t](g,0,0,TEAM[ME],.3);ICON[t]=c.toDataURL()}
  for(const k of UK)ICON['u:'+k]=upIcon(k);
  $('#iIdle').src=ICON.worker;$('#iArmy').src=ICON.spear;
  $('#triRow').innerHTML=['spear','rider','archer','spear'].map((t,i)=>`${i?'<span>يغلب</span>':''}<figure><img src="${ICON[t]}" alt=""><figcaption>${UNITS[t].n}</figcaption></figure>`).join('');
  grpSig='';
}
function costHtml(c){return `${c.food?`<span><i class="f"></i>${c.food}</span>`:''}${c.gold?`<span><i class="g"></i>${c.gold}</span>`:''}`}
function toast(msg,kind,go){if(!running&&!S?.over)return;for(const t of el.toasts.children)if(t.dataset.m===msg)return;const d=document.createElement('div');d.className='toast'+(kind?' '+kind:'');d.dataset.m=msg;d.textContent=msg;
  if(go){const b=document.createElement('button');b.textContent='روح';b.onclick=()=>{const e=go.id&&S.ents.get(go.id),p=e?[e.x,e.y]:go.id?null:go;if(p)centerOn(p[0],p[1]);d.remove()};d.append(b)}
  el.toasts.prepend(d);while(el.toasts.children.length>3)el.toasts.lastChild.remove();setTimeout(()=>d.remove(),go?5500:3200);if(kind==='bad'&&!go)sfx('bad')}
function alertHit(t){const tm=t.team;if(S.t-(lastAlert[tm]??-99)<10)return;if(tm===ME&&onScreen(t.x,t.y))return;lastAlert[tm]=S.t;note(tm,t.k==='b'?'قاعدتك تنهجم!':'جيشك ينضرب!','bad',[t.x,t.y],'alert')}
function selList(){const a=[];for(const id of sel){const e=S.ents.get(id);if(e)a.push(e);else sel.delete(id)}return a}
const selUnits=()=>selList().filter(e=>e.k==='u'&&e.team===ME);
const myUnits=t=>[...S.ents.values()].filter(e=>e.k==='u'&&e.team===ME&&(!t||e.type===t));
const myBlds=t=>[...S.ents.values()].filter(e=>e.k==='b'&&e.team===ME&&(!t||e.type===t));
const relName=t=>t===NEU?'':friendly(t)?'حليفك':S.teams.length>2?TEAM[t].n:'العدو';
function act(c){if(ROLE==='guest'){netSend({k:'cmd',c});return true}return applyCmd(ME,c)}
function panelUpdate(){
  const list=selList();let sig;
  if(placing)sig='P'+placing.type+(placing.a?'a':'');
  else if(!list.length){sig='N';for(const e of S.ents.values())if(e.k==='b'&&e.team===ME&&e.done&&(BLDS[e.type].trains||BLDS[e.type].research))sig+=e.type[0]}
  else{const e=list[0];
    if(e.k==='u'&&e.team===ME){const by={};list.forEach(u=>by[u.type]=(by[u.type]||0)+1);sig='U'+JSON.stringify(by)+(retreat?'R':'')+(formOn?'F':'')+(cmdMode||'')+(list.length===1?'L'+(e.lv||0):'');if(by.worker)sig+=BUILD_LIST.map(t=>(afford(ME,bc(ME,t))?1:0)+''+(reqOk(ME,t)?1:0)+(BLDS[t].max&&myBlds(t).length>=BLDS[t].max?'m':'')).join('');const h=list.find(u=>isHero(u.type));if(h)sig+=h.cry>S.t?'c':'C';if(by.transport)sig+='T'+list.reduce((a,s)=>a+cargoN(s),0)}
    else if(e.k==='b'&&e.team===ME){const d=BLDS[e.type],ts=trainsOf(ME,e.type);sig='B'+e.id+e.done+e.q.join()+(e.type==='port'?portSea(e):'')+(ts?ts.map(t=>(afford(ME,uc(ME,t))?1:0)+(reqOk(ME,t)?1:0)+(isHero(t)&&heroBusy(ME)?'h':'')).join(''):'')+(d.research?UK.map(k=>S.up[ME][k]+(afford(ME,UPG[k].cost[Math.min(1,S.up[ME][k])])?1:0)+(upBusy(ME,k)?'b':'')).join(''):'')+(e.type==='market'?mkPrice(ME,'fg')+'/'+mkPrice(ME,'gf')+(S.res[ME].food>=100?1:0)+(S.res[ME].gold>=100?1:0):'')+(e.type==='keep'?allyOf(ME)+''+(S.res[ME].food>=100?1:0)+(S.res[ME].gold>=100?1:0):'')}
    else sig='I'+e.id}
  if(sig!==panelSig){panelSig=sig;renderPanel(list)}
  panelDyn(list);
}
function renderPanel(list){
  let name='',row='',tip='';
  if(placing&&LINE[placing.type]){const a=placing.a,wl=placing.type==='wall',nm=wl?'السور':'الخندق',c=bc(ME,placing.type);name=a?`وين ينتهي ${nm}؟`:`وين يبدأ ${nm}؟`;row=`<button class="cb wide go" data-a="place">${SVG_OK}<b>${a?'ابنِ '+nm:'ابدأ هنا'}</b></button><button class="cb wide" data-a="unplace">${SVG_STOP}<b>إلغاء</b></button>`;tip=`${nm} خط مستقيم لين ٢٤ قطعة، وكل قطعة بـ ${arN(c.food)} تمر${c.gold?` و${arN(c.gold)} ذهب`:''}. `+(a?'حرّك النهاية، والقطع الحمرا ما تنبني.':(isTouch?'اضغط بالخريطة وين يبدأ، وبعدين «ابدأ هنا».':`اضغط وين يبدأ ${nm}.`))+(wl?' وتقدر تحط بوابة أو برج فوق أي قطعة سور.':' العدو يمشي فيه بنص سرعته.')}
  else if(placing){const d=BLDS[placing.type];name='وين تبني '+d.n+'؟';row=`<button class="cb wide go" data-a="place">${SVG_OK}<b>ابنِ هنا</b></button><button class="cb wide" data-a="unplace">${SVG_STOP}<b>إلغاء</b></button>`;tip=(d.water?'الميناء لازم يلاصق الماء، بحر أو واحة. ':'')+`${isTouch?'اضغط بالخريطة تحرّك المبنى، وبعدين اضغط «ابنِ هنا»':'حرّك الماوس للمكان واضغط كليك'}. الأخضر يعني المكان ينفع.`}
  else if(!list.length){name='اختر عامل أو مبنى';const bs=myBlds().filter(e=>e.done&&(BLDS[e.type].trains||BLDS[e.type].research));const seen=new Set();
    row=bs.filter(b=>!seen.has(b.type)&&seen.add(b.type)).map(b=>`<button class="cb" data-a="selb" data-i="${b.id}"><img src="${ICON[b.type]}" alt=""><b>${BLDS[b.type].n}</b></button>`).join('');tip='اضغط على عامل عشان تجمع وتبني، أو على القلعة عشان تدرّب عمّال.'}
  else{const e=list[0];
    if(e.k==='u'&&e.team===ME){const by={};list.forEach(u=>by[u.type]=(by[u.type]||0)+1);const types=Object.keys(by);
      name=list.length===1?UNITS[e.type].n+(e.lv?' '+'★'.repeat(e.lv):''):`${list.length} وحدات`;
      if(types.length>1)row+=types.map(t=>`<button class="cb sm" data-a="only" data-t="${t}"><img src="${ICON[t]}" alt=""><b>${UNITS[t].n}</b><span class="c">×${by[t]}</span></button>`).join('');
      const hero=list.find(u=>isHero(u.type)),mil=list.some(u=>u.type!=='worker'&&u.type!=='carv');
      if(hero)row+=`<button class="cb${hero.cry>S.t?' off':' on'}" data-a="cry">${hero.type==='heroA'?SVG_RAIN:hero.type==='heroM'?SVG_COIN:SVG_CRY}<b>${ABIL[hero.type].n}</b><span class="c" id="cryT"></span></button>`;
      if(by.scout)row+=`<button class="cb" data-a="explore">${SVG_EYE}<b>استكشف</b></button>`;
      if(by.trader)row+=`<button class="cb" data-a="route">${SVG_TRADE}<b>تاجر</b></button>`;
      if(by.transport){const n=list.reduce((a,s)=>a+cargoN(s),0);row+=`<button class="cb${n?'':' off'}" data-a="unload">${SVG_UNLOAD}<b>نزّل الجيش</b><span class="c">${n}/${UNITS.transport.cap}</span></button>`}
      if(by.worker)row+=BUILD_LIST.filter(t=>!(S.sv&&t==='wonder')).map(t=>{const d=BLDS[t],c=bc(ME,t),off=!afford(ME,c)||!reqOk(ME,t)||(d.max&&myBlds(t).length>=d.max);return `<button class="cb${off?' off':''}" data-a="build" data-t="${t}"><img src="${ICON[t]}" alt=""><b>${d.n}</b><span class="c">${costHtml(c)}</span></button>`}).join('');
      if(mil)row+=`<button class="cb${formOn?' on':''}" data-a="form" aria-pressed="${formOn}">${SVG_LINE}<b>صف</b></button><button class="cb${cmdMode==='patrol'?' on':''}" data-a="patrol">${SVG_PATROL}<b>دورية</b></button><button class="cb${cmdMode==='guard'?' on':''}" data-a="guard">${SVG_GUARD}<b>احمِ</b></button>`;
      row+=`<button class="cb${retreat?' on':''}" data-a="retreat">${SVG_BACK}<b>انسحاب</b></button><button class="cb" data-a="stop">${SVG_STOP}<b>وقف</b></button>`;
      if(cmdMode==='patrol')tip='اضغط بالخريطة على النقطة الثانية، ويمشون رايح جاي بينها وبين مكانهم، ويهاجمون أي عدو يشوفونه.';
      else if(cmdMode==='guard')tip='اضغط على وحدة من جماعتك، مثل البطل أو القافلة، ويمشون معها ويدافعون عنها.';
      else if(hero)tip=ABIL[hero.type].tip;
      else if(by.transport)tip=list.length===1&&!by.worker&&Object.keys(by).length===1?'اختر جيش واضغط على السفينة يركبون. وبعدين اختر السفينة واضغط على البر تنزّلهم هناك.':'اختر السفينة لحالها عشان تحرّكها.';
      else if(formOn&&mil)tip='«صف» شغّال: الجيش يمشي بصفوف، اللي يضربون قريب قدّام واللي يرمون ورا.';
      else if(by.worker&&list.some(u=>u.st==='build'))tip='إذا حطّيت مبنى ثاني والعامل يبني، يخلص اللي بيده ويروح له.';
      else if(by.trader)tip='اضغط على سوق بعيد، لك أو لحليفك، ويمشي بينه وبين سوقك ويجيب ذهب. كل ما بعد زاد الذهب، وسوق حليفك يعطي زيادة ٢٥٪.';
      else if(by.scout&&list.length===1)tip=UNITS.scout.hint+'.';
      else if(by.carv)tip='قافلتك رايحة للعلم الذهبي. تقدر تحرّكها تبعد عن الخطر، وبعدها تكمل طريقها لحالها.';
      else if(list.length===1&&e.lv)tip=`محارب قديم (${LVN[e.lv]}): هجومه أقوى ${15*e.lv}٪ وصحته أكثر.`;
      else if(!by.worker)tip=list.length===1&&UNITS[e.type].hint?UNITS[e.type].hint+'.':'اضغط على العدو تهاجمه، أو بالأرض يتحرّكون ويهاجمون أي عدو بطريقهم.'}
    else if(e.k==='b'&&e.team===ME){const d=BLDS[e.type];name=d.n;
      if(!e.done)row=`<div class="prog"><span>يتبني</span><div class="bar"><i id="bProg"></i></div><b id="bPct"></b></div>`,tip='اختر عمّال واضغط على المبنى عشان يساعدون بالبناء.';
      else{const ts=trainsOf(ME,e.type),noSea=e.type==='port'&&portSea(e)<0;if(ts&&!noSea)row+=ts.map(t=>{const u=UNITS[t],c=uc(ME,t),off=!afford(ME,c)||!reqOk(ME,t)||(isHero(t)&&heroBusy(ME));return `<button class="cb${off?' off':''}${u.tribe?' tr':''}" data-a="train" data-t="${t}"><img src="${ICON[t]}" alt=""><b>${u.n}</b><span class="c">${costHtml(c)}</span></button>`}).join('');
        if(e.type==='market'){const r=S.res[ME];for(const[k,g,gt]of[['fg','food','gold'],['gf','gold','food']])row+=`<button class="cb wide${r[g]<100?' off':''}" data-a="trade" data-t="${k}"><b>بدّل ١٠٠ ${RN[g]}</b><span class="c">${costHtml({[gt]:mkPrice(ME,k)})}</span></button>`}
        if(e.type==='keep'){const al=allyOf(ME);if(al>=0){const r=S.res[ME];for(const g of['food','gold'])row+=`<button class="cb wide${r[g]<100?' off':''}" data-a="gift" data-t="${g}"><b>أرسل ١٠٠ ${RN[g]}</b><span class="c">لحليفك</span></button>`}}
        if(d.research)row+=UK.map(k=>{const lv=S.up[ME][k],c=UPG[k].cost[Math.min(1,lv)],off=lv>=2||!afford(ME,c)||upBusy(ME,k)||e.q.length;return `<button class="cb${off?' off':''}" data-a="res" data-t="${k}"><img src="${ICON['u:'+k]}" alt=""><b>${UPG[k].n}</b><span class="c">${lv>=2?'كاملة':costHtml(c)}</span><i class="lv">${lv}/2</i></button>`}).join('');
        if(e.q.length)row+=`<div class="queue">${e.q.map((t,i)=>`<button class="qi" data-a="unq" data-i="${i}" aria-label="إلغاء ${(UNITS[t]||UPG[t]).n}" title="اضغط تلغيه"><img src="${ICON[t]||ICON['u:'+t]}" alt="">${i===0?'<i id="qProg"></i>':''}</button>`).join('')}</div>`;
        tip=d.research?(e.q.length?`يشتغل على: ${UPG[e.q[0]].n}. ${UPG[e.q[0]].d}.`:'كل ترقية لها مستويين. '+d.hint+'.'):noSea?'الميناء هذا على ماء صغير. السفن تحتاج بحر، ابنِ ميناء ثاني على الساحل.':e.type==='market'?'كل ما بدّلت يغلى السعر شوي، ويرجع لحاله مع الوقت. والكمبيوتر بعد يستخدم السوق.':e.type==='keep'&&allyOf(ME)>=0?'تقدر ترسل تمر أو ذهب لحليفك إذا احتاج. '+d.hint:e.type==='wonder'&&e.wt?`احمها! باقي ${fmtTime(Math.max(0,e.wt-S.t))} وتفوز.`:`${d.trains?'اضغط بالخريطة تحدد وين يتجمّعون. ':''}${d.hint||''}`}}
    else if(e.k==='r'){name=e.type==='gold'?'منجم ذهب':e.type==='meat'?'صيد':'نخلة';tip=e.type==='gold'?'اختر عمّال واضغط على المنجم يجمعون ذهب.':e.type==='meat'?'العمّال يجمعون لحمه بسرعة، ويحسب لك مثل التمر.':'اختر عمّال واضغط على النخلة يجمعون تمر.'}
    else if(e.type==='carv'){name='قافلة تجارية';tip='اختر جيشك واضغط عليها تنهبها: كل جمل يعطيك ٩٠ ذهب و٦٠ تمر.'}
    else if(e.type==='gazelle'){name='غزال';tip='اختر عمّال واضغط عليه يصطادونه، ولحمه يحسب لك تمر.'}
    else if(e.type==='wolf'){name='ذيب';tip='الذياب تهاجم اللي يقرّب من وكرها. خذ جيش واضغط عليها.'}
    else{const d=e.k==='u'?UNITS[e.type]:BLDS[e.type];name=`${d.n} (${relName(e.team)})`;tip=friendly(e.team)?'هذا من فريق حليفك، يحارب معك.':'اختر جيشك واضغط عليه عشان تهاجمه.'}}
  el.pName.textContent=name;el.pRow.innerHTML=row;el.pRow.hidden=!row;el.pTip.textContent=tip;el.pTip.hidden=!tip;
}
function panelDyn(list){const e=list[0];
  if(!e||placing){el.pInfo.innerHTML='';return}
  if(e.k==='r')el.pInfo.textContent=`باقي ${e.amt} ${RN[e.type]}`;
  else if(list.length===1){const f=Math.max(0,e.hp/e.mhp);el.pInfo.innerHTML=`<span class="hpb"><i style="width:${f*100}%;background:${f>.6?'#6fd05a':f>.3?'#f2c43a':'#ef5a43'}"></i></span>${Math.ceil(e.hp)}/${e.mhp}`}
  else el.pInfo.innerHTML='';
  const bp=document.getElementById('bProg');if(bp&&e.k==='b'){bp.style.width=e.prog*100+'%';document.getElementById('bPct').textContent=Math.floor(e.prog*100)+'%'}
  const qp=document.getElementById('qProg');if(qp&&e.k==='b'&&e.q.length){const it=e.q[0],tt=UNITS[it]?UNITS[it].time:UPG[it].time[Math.min(1,S.up[e.team][it])];qp.style.width=Math.min(100,e.qt/tt*100)+'%'}
  const ct=document.getElementById('cryT');if(ct){const h=list.find(u=>isHero(u.type));ct.textContent=h&&h.cry>S.t?Math.ceil(h.cry-S.t)+'ث':'جاهزة'}}
let lastTop='',idleList=[],idleI=0,grpSig='',achT=0;
function objUI(){const w=S&&!S.camp&&wonderInfo(),on=!!(S&&(S.camp||w||S.sv)&&!RP&&running);el.obj.hidden=!on;if(!on)return;
  const t=S.sv?`<b>الصمود:</b> ${S.sv.n?`الموجة ${arN(S.sv.n)} · `:''}الجاية بعد ${fmtTime(Math.max(0,S.sv.next-S.t))}`:S.camp?'<b>المهمة:</b> '+objText():`<b>${friendly(w.team)?(w.team===ME?'عجيبتك':'عجيبة حليفك'):'عجيبة '+TEAM[w.team].n}:</b> باقي ${fmtTime(Math.max(0,w.wt-S.t))}`;if(el.obj.dataset.t!==t){el.obj.dataset.t=t;el.obj.innerHTML=t}}
function uiTick(){if(!S)return;{const s=ED?-1:seaI(),tg=$('#seaTag'),k=s<0?'':s+'';if(tg.dataset.k!==k){tg.dataset.k=k;tg.hidden=s<0;if(s>=0){tg.textContent=SEAS[s].n;tg.style.setProperty('--sc',SEAS[s].c);tg.title=SEAS[s].d}}}const dk=dipOk();if($('#bDip').hidden===dk){$('#bDip').hidden=!dk;if(!dk)$('#dipPop').hidden=true}const co=chatOk();if($('#bChat').hidden===co){$('#bChat').hidden=!co;if(!co)$('#chatPop').hidden=true}const r=S.res[ME],p=POP[ME],s=`${r.food|0}|${r.gold|0}|${p.u}/${p.c}`;
  if(s!==lastTop){lastTop=s;el.rFood.textContent=r.food|0;el.rGold.textContent=r.gold|0;el.rPop.textContent=p.u+'/'+p.c;el.popBox.classList.toggle('full',p.u>=p.c)}
  idleList=myUnits('worker').filter(e=>e.st==='idle');el.nIdle.hidden=!idleList.length;el.nIdle.textContent=idleList.length;panelUpdate();grpTick();objUI();if((achT-=.2)<=0){achT=1;achTick()}}
function selectOnly(e){sel=new Set([e.id]);panelSig=''}
function startPlacing(t){const d=BLDS[t];if(d.max&&myBlds(t).length>=d.max){toast(`عندك ${d.max} من ${d.n}، وهذا أقصى شي`,'bad');return}
  let tx=Math.round((cam.x+W/2/cam.z)/TS-d.w/2),ty=Math.round((cam.y+(H/2-48)/cam.z)/TS-d.h/2),found=false;const ok=(x,y)=>canPlace(t,x,y,0,true)&&(!d.water||nearWater(x,y,d.w,d.h));
  outer:for(let r=0;r<(d.water?44:8);r++)for(let y=ty-r;y<=ty+r;y++)for(let x=tx-r;x<=tx+r;x++){if(Math.max(Math.abs(x-tx),Math.abs(y-ty))!==r)continue;if(ok(x,y)){tx=x;ty=y;found=true;break outer}}
  if(d.water){if(!found)toast('ما لقيت ماء قريب مكشوف. حرّك الخريطة لمكان فيه بحر أو واحة','bad');else{const px=(tx+d.w/2)*TS,py=(ty+d.h/2)*TS;if(!onScreen(px,py))centerOn(px,py)}}
  placing={type:t,tx,ty};panelSig=''}
function movePlacing(wx,wy){const d=BLDS[placing.type];placing.tx=Math.round(wx/TS-d.w/2);placing.ty=Math.round(wy/TS-d.h/2)}
const ownWallAt=(x,y)=>[...S.ents.values()].some(e=>e.k==='b'&&e.type==='wall'&&e.team===ME&&e.tx===x&&e.ty===y&&e.done);
function placeTiles(){const p=placing;if(!p)return[];if(LINE[p.type])return p.a?wallTiles(p.a,[p.tx,p.ty]):[[p.tx,p.ty]];const d=BLDS[p.type],o=[];for(let y=p.ty;y<p.ty+d.h;y++)for(let x=p.tx;x<p.tx+d.w;x++)o.push([x,y]);return o}
function placeOk(x,y){const p=placing,d=BLDS[p.type];if(!S.explored[idx(x,y)]&&inMap(x,y))return false;if((p.type==='gate'||p.type==='wtower')&&ownWallAt(x,y))return true;return walk(x,y)&&(!d.water||nearWater(p.tx,p.ty,d.w,d.h))}
function confirmPlace(){const p=placing;if(!p)return;const d=BLDS[p.type],cost=bc(ME,p.type);
  if(LINE[p.type]){const nm=p.type==='wall'?'السور':'الخندق';if(!p.a){if(!canPlace(p.type,p.tx,p.ty,0,true)){toast(`ما ينفع تبدأ ${nm} هنا`,'bad');return}p.a=[p.tx,p.ty];panelSig='';toast(isTouch?`اضغط وين ينتهي ${nm}، وبعدين «ابنِ ${nm}»`:`اضغط وين ينتهي ${nm}`);return}
    const ts=wallTiles(p.a,[p.tx,p.ty]).filter(([x,y])=>canPlace(p.type,x,y,0,true));if(!ts.length){toast(`ما ينفع تبني ${nm} هنا`,'bad');return}if(!afford(ME,cost)){toast(lack(cost),'bad');return}
    const ws=selUnits().filter(u=>u.type==='worker'),n=Math.min(ts.length,Math.floor(Math.min(S.res[ME].food/cost.food,cost.gold?S.res[ME].gold/cost.gold:1e9)));act({c:'wall',t:p.type,pts:ts,ids:ws.map(u=>u.id)});placing=null;sfx('ok');panelSig='';
    toast(n<ts.length?`بدأوا يبنون ${arN(n)} من ${arN(ts.length)} قطعة، والباقي ما كفاه التمر والذهب`:`بدأوا يبنون ${p.type==='wall'?'سور':'خندق'} من ${arN(ts.length)} قطعة`,n<ts.length?'bad':'good');return}
  if((p.type==='gate'||p.type==='wtower')&&ownWallAt(p.tx,p.ty)){if(!reqOk(ME,p.type)){toast(`لازم تبني ${BLDS[d.req].n} أول`,'bad');return}if(!afford(ME,cost)){toast(lack(cost),'bad');return}act({c:'place',t:p.type,tx:p.tx,ty:p.ty,ids:selUnits().filter(u=>u.type==='worker').map(u=>u.id)});placing=null;sfx('ok');panelSig='';toast(p.type==='gate'?'بيحطون بوابة مكان قطعة السور':'بيبنون برج فوق السور','good');return}if(!canPlace(p.type,p.tx,p.ty,0,true)){toast('ما ينفع تبني هنا','bad');return}
  if(d.water&&!nearWater(p.tx,p.ty,d.w,d.h)){toast('الميناء لازم يلاصق الماء','bad');return}
  if(!afford(ME,cost)){toast(lack(cost),'bad');return}const ws=selUnits().filter(u=>u.type==='worker'),busy=ws.some(w=>w.st==='build');
  act({c:'place',t:p.type,tx:p.tx,ty:p.ty,ids:ws.map(u=>u.id)});placing=null;addFx('ring',(p.tx+d.w/2)*TS,(p.ty+d.h)*TS,{c:'#ffe08a'});sfx('ok');panelSig='';
  if(busy)toast(ws.length>1?'اللي يبنون بيروحون له بعد ما يخلصون اللي بيدهم':'العامل بيبنيه بعد ما يخلص المبنى اللي بيده')}

// ================= control groups =================
function grpUnits(i){return(GRP[i]||[]).map(id=>S.ents.get(id)).filter(e=>e&&e.k==='u'&&e.team===ME)}
function setGroup(i){const u=selUnits();if(!u.length){toast('اختر وحدات أول، وبعدين احفظها بالمجموعة','bad');return}GRP[i]=u.map(e=>e.id);toast(`حفظت ${u.length} بالمجموعة ${i+1}`);sfx('ok');grpSig=''}
function useGroup(i){const u=grpUnits(i);GRP[i]=u.map(e=>e.id);
  if(!u.length){if(selUnits().length)setGroup(i);else toast(`المجموعة ${i+1} فاضية. اختر وحدات، واضغط مطوّل على الرقم تحفظها`,'bad');return}
  const same=u.length===sel.size&&u.every(e=>sel.has(e.id));sel=new Set(u.map(e=>e.id));retreat=false;placing=null;panelSig='';sfx('sel');
  if(same){let x=0,y=0;for(const e of u){x+=e.x;y+=e.y}centerOn(x/u.length,y/u.length)}}
function grpTick(){const info=[0,1,2].map(i=>{const u=grpUnits(i),by={};for(const e of u)by[e.type]=(by[e.type]||0)+1;const top=Object.keys(by).sort((a,b)=>by[b]-by[a])[0]||'';return[u.length,top]});
  const sig=JSON.stringify(info);if(sig===grpSig)return;grpSig=sig;
  el.groups.querySelectorAll('.gb').forEach((b,i)=>{const[n,t]=info[i];b.classList.toggle('empty',!n);b.innerHTML=`<b>${i+1}</b>${n?`<img src="${ICON[t]}" alt=""><small>${n}</small>`:''}`;b.setAttribute('aria-label',n?`المجموعة ${i+1}: ${n} وحدات`:`المجموعة ${i+1} فاضية`)})}
el.groups.querySelectorAll('.gb').forEach((b,i)=>{let tm=0,fired=false;
  b.addEventListener('pointerdown',e=>{if(!running||paused)return;audio();fired=false;tm=setTimeout(()=>{fired=true;setGroup(i);try{navigator.vibrate&&navigator.vibrate(15)}catch(_){}},450)});
  const up=e=>{clearTimeout(tm);if(!fired&&running&&!paused&&e.type==='pointerup')useGroup(i);fired=true};
  b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('pointerleave',()=>clearTimeout(tm));b.addEventListener('contextmenu',e=>e.preventDefault())});

// ================= input =================
const ptrs=new Map();let lpTimer=0,lastTap={id:0,t:0};
const toWorld=(sx,sy)=>[cam.x+sx/cam.z,cam.y+sy/cam.z];
function pick(wx,wy){let best=null,bd=1e9;
  for(const e of S.ents.values()){if(e.k!=='u'||!seenE(e))continue;const d=Math.hypot(e.x-wx,e.y-4-wy);if(d<UNITS[e.type].r+8&&d<bd){bd=d;best=e}}if(best)return best;
  for(const e of S.ents.values()){if(e.k==='u'||!seenE(e))continue;
    const x0=e.tx*TS,y0=e.ty*TS,up=e.k==='r'?(e.type==='food'?26:8):e.type==='tower'?44:22;if(wx>=x0&&wx<=x0+e.w*TS&&wy>=y0-up&&wy<=y0+e.h*TS)return e}return null}
function orderAt(units,wx,wy,hit){const rt=retreat;retreat=false;
  act({c:'go',ids:units.map(u=>u.id),x:Math.round(wx),y:Math.round(wy),h:hit?hit.id:0,r:rt?1:0,f:formOn?1:0});
  if(rt){addFx('ring',wx,wy,{c:'#ffe08a'});panelSig=''}
  else if(hit&&isEnemy(ME,hit.team))addFx('ring',hit.x,hit.y+(hit.k==='b'?hit.h*TS/2:0),{c:'#ff6a5a'});
  else if(hit&&(hit.k==='r'||hit.k==='b'))addFx('ring',hit.x,hit.y,{c:'#ffe08a'});else addFx('ring',wx,wy);
  sfx('ok')}
function rallyCmd(wx,wy,hit){const l=selList();if(l.length!==1)return false;const b=l[0];if(b.k!=='b'||b.team!==ME||!b.done||!BLDS[b.type].trains)return false;
  act({c:'rally',b:b.id,x:Math.round(wx),y:Math.round(wy),h:hit?hit.id:0});if(ROLE==='guest')b.rally={x:wx,y:wy};addFx('ring',wx,wy,{c:'#cfe4ff'});sfx('sel');return true}
function tap(sx,sy,btn,shift,mouse){
  if(!running||paused)return;const[wx,wy]=toWorld(sx,sy);
  if(placing){movePlacing(wx,wy);if(mouse)confirmPlace();return}
  if(cmdMode&&cmdMode.startsWith('ping:')){const m=cmdMode.slice(5);cmdMode=null;panelSig='';if(btn!==2)sendPing(m,wx,wy);return}
  const hit=pick(wx,wy),units=selUnits();
  if(cmdMode&&units.length&&btn!==2){const m=cmdMode;cmdMode=null;panelSig='';
    if(m==='patrol'){act({c:'patrol',ids:units.map(u=>u.id),x:Math.round(wx),y:Math.round(wy)});addFx('ring',wx,wy,{c:'#ffe08a'});sfx('ok');toast('بدأوا دورية رايح جاي');return}
    if(hit&&hit.k==='u'&&friendly0(ME,hit.team)){const ids=units.filter(u=>u.id!==hit.id&&u.nav===hit.nav).map(u=>u.id);if(ids.length){act({c:'guard',ids,t:hit.id});addFx('ring',hit.x,hit.y,{c:'#b8f0c0'});sfx('ok');toast(`بيمشون مع ${UNITS[hit.type].n} ويحمونه`);return}}
    toast('اضغط على وحدة من جماعتك عشان يحمونها','bad');cmdMode='guard';return}
  if(btn===2){if(units.length)orderAt(units,wx,wy,hit);else rallyCmd(wx,wy,hit);return}
  if(hit&&hit.team===ME){
    if(units.length&&hit.k==='b'&&units.some(u=>u.type==='worker')&&(!hit.done||hit.hp<hit.mhp)){orderAt(units,wx,wy,hit);return}
    const now=performance.now();
    if(hit.k==='u'&&lastTap.id===hit.id&&now-lastTap.t<400){sel=new Set(myUnits(hit.type).filter(e=>onScreen(e.x,e.y)).map(e=>e.id));lastTap.id=0;sfx('sel');panelSig='';return}
    lastTap={id:hit.id,t:now};
    if(shift&&hit.k==='u'){if(sel.has(hit.id))sel.delete(hit.id);else{for(const id of[...sel]){const e=S.ents.get(id);if(!e||e.k!=='u'||e.team!==ME)sel.delete(id)}sel.add(hit.id)}}else sel=new Set([hit.id]);
    retreat=false;cmdMode=null;selSfx([hit]);panelSig='';return}
  if(units.length){orderAt(units,wx,wy,hit);return}
  if(rallyCmd(wx,wy,hit))return;
  sel=hit?new Set([hit.id]):new Set();panelSig='';
}
function sendPing(m,x,y){if(ROLE==='guest'&&PCOL[m])showPing(m,x,y);const r=act({c:'ping',m,x:Math.round(x||0),y:Math.round(y||0)});if(r===false){toast('استنّى شوي قبل الرسالة الجاية','bad');return}if(ROLE!=='guest'&&PCOL[m])showPing(m,x,y);sfx('ping');toast(`أرسلت: ${PMSG[m]}`)}
const chatOk=()=>!!(S&&running&&!RP&&!ED&&!S.tut&&(allyOf(ME)>=0||ROLE!=='solo'));
function chatOpen(on){const p=$('#chatPop');if(on===undefined)on=p.hidden;if(on){const al=allyOf(ME)>=0;p.innerHTML=(al?['help','atk','warn','ok']:['gl','gg','ok']).map(k=>`<button data-q="${k}"${PCOL[k]?` style="--pc:${PCOL[k]}"`:''}>${PMSG[k]}${PCOL[k]?'<small>حدّد المكان</small>':''}</button>`).join('')}p.hidden=!on}
$('#bChat').onclick=e=>{e.stopPropagation();audio();if(chatOk())chatOpen()};
$('#chatPop').onclick=e=>{const b=e.target.closest('[data-q]');if(!b)return;e.stopPropagation();const m=b.dataset.q;chatOpen(false);if(!chatOk())return;if(PCOL[m]){cmdMode='ping:'+m;panelSig='';toast('اضغط بالخريطة على المكان')}else sendPing(m)};
const aiSeat=t=>ROLE==='guest'?!(S.nm&&S.nm[t]):!HUM.includes(t)&&!!S.ai[t];
const dipOk=()=>!!(S&&running&&!RP&&!ED&&dipMode()&&!S.dead.includes(ME)&&S.teams.some(t=>t!==ME&&!S.dead.includes(t)&&aiSeat(t)));
function dipOpen(on){const p=$('#dipPop');if(on===undefined)on=p.hidden;if(on){const rows=S.teams.filter(t=>t!==ME&&!S.dead.includes(t)).map(t=>{const al=S.ally[t]===S.ally[ME],tr=truceOn(ME,t),ai=aiSeat(t),st=al?'حليفك':tr?`هدنة · باقي ${fmtTime(S.tr[ME*4+t]-S.t)}`:'حرب';
    const bt=!ai?'<small>لاعب: تفاهم معه بالرسائل السريعة</small>':al?'':`<span class="dr">${tr?'':`<button data-dt="${t}" data-dk="truce">اطلب هدنة</button>`}<button class="al" data-dt="${t}" data-dk="ally">اطلب تحالف</button></span>`;
    return `<div class="dp" style="--pc:${TEAM[t].m}"><b>${esc(teamName(t))}</b><small>${st}</small>${bt}</div>`}).join('');
  p.innerHTML=`<h4>الهدنة والتحالف</h4>${rows}<p class="dn">الكمبيوتر يقبل الهدنة إذا جيشك قوي، أو إذا فيه عدو أقوى منه. ويقبل التحالف إذا فيه فريق ثالث أقوى منكم.</p>`;$('#chatPop').hidden=true}p.hidden=!on}
$('#bDip').onclick=e=>{e.stopPropagation();audio();if(dipOk())dipOpen()};
$('#dipPop').onclick=e=>{const b=e.target.closest('[data-dt]');if(!b)return;e.stopPropagation();act({c:'dip',to:+b.dataset.dt,d:b.dataset.dk});sfx('ok');if(ROLE==='guest')toast('أرسلت طلبك، ننتظر الرد…');dipOpen(false)};
addEventListener('pointerdown',e=>{const p=$('#dipPop');if(!p.hidden&&!p.contains(e.target)&&!$('#bDip').contains(e.target))p.hidden=true},true);
addEventListener('pointerdown',e=>{const p=$('#chatPop');if(!p.hidden&&!p.contains(e.target)&&e.target.id!=='bChat'&&!$('#bChat').contains(e.target))p.hidden=true},true);
function boxSelect(g,shift){const[ax,ay]=toWorld(Math.min(g.sx,g.x2),Math.min(g.sy,g.y2)),[bx,by]=toWorld(Math.max(g.sx,g.x2),Math.max(g.sy,g.y2));
  const ids=[];for(const e of S.ents.values())if(e.k==='u'&&e.team===ME&&e.x>=ax-6&&e.x<=bx+6&&e.y>=ay-6&&e.y<=by+6)ids.push(e.id);
  if(!ids.length&&!shift)return;if(!shift)sel=new Set();ids.forEach(i=>sel.add(i));retreat=false;cmdMode=null;selSfx(ids.map(i=>S.ents.get(i)));panelSig=''}
function selSfx(l){const t=new Set(l.filter(Boolean).map(e=>e.type));sfx(t.has('camel')||t.has('camelA')?'camel':t.has('rider')?'horse':t.has('warship')||t.has('transport')?'splash':'sel')}
cv.addEventListener('pointerdown',e=>{if(!S)return;audio();if(e.pointerType!=='mouse')isTouch=true;try{cv.setPointerCapture(e.pointerId)}catch(_){}ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===2){clearTimeout(lpTimer);const[a,b]=[...ptrs.values()],w=toWorld((a.x+b.x)/2,(a.y+b.y)/2);gesture={type:'pinch',d0:Math.hypot(a.x-b.x,a.y-b.y)||1,z0:cam.z,wx:w[0],wy:w[1]};return}
  if(ptrs.size>2)return;const mouse=e.pointerType==='mouse';
  gesture={type:'pend',mouse,btn:e.button,sx:e.clientX,sy:e.clientY,lx:e.clientX,ly:e.clientY,x2:e.clientX,y2:e.clientY,shift:e.shiftKey};
  if(ED&&ED.tool!=='pan'&&(!mouse||e.button===0)){gesture.type='paint';ED.down=1;edPaint(e.clientX,e.clientY);return}
  if(!mouse&&!placing&&running&&!paused)lpTimer=setTimeout(()=>{if(gesture&&gesture.type==='pend'){gesture.type='box';try{navigator.vibrate&&navigator.vibrate(12)}catch(_){}}},380)});
cv.addEventListener('pointermove',e=>{if(!S)return;if(e.pointerType==='mouse'&&placing&&!paused){const w=toWorld(e.clientX,e.clientY);movePlacing(w[0],w[1])}
  const p=ptrs.get(e.pointerId);if(!p)return;p.x=e.clientX;p.y=e.clientY;const g=gesture;if(!g)return;
  if(g.type==='pinch'){if(ptrs.size<2)return;const[a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y);cam.z=clamp(g.z0*d/g.d0,ZMIN(),ZMAX);cam.x=g.wx-(a.x+b.x)/2/cam.z;cam.y=g.wy-(a.y+b.y)/2/cam.z;clampCam();return}
  if(g.type==='paint'){const d=Math.hypot(e.clientX-g.lx,e.clientY-g.ly),n=Math.max(1,Math.ceil(d/(TS*cam.z*.5)));for(let i=1;i<=n;i++)edPaint(g.lx+(e.clientX-g.lx)*i/n,g.ly+(e.clientY-g.ly)*i/n);g.lx=e.clientX;g.ly=e.clientY;return}
  if(g.type==='pend'&&Math.hypot(e.clientX-g.sx,e.clientY-g.sy)>9){clearTimeout(lpTimer);g.type=g.mouse?(g.btn===0&&!placing&&running?'box':'pan'):'pan'}
  if(g.type==='pan'){cam.x-=(e.clientX-g.lx)/cam.z;cam.y-=(e.clientY-g.ly)/cam.z;clampCam()}
  if(g.type==='box'){g.x2=e.clientX;g.y2=e.clientY}
  g.lx=e.clientX;g.ly=e.clientY});
function endPtr(e,cancel){if(!ptrs.has(e.pointerId))return;ptrs.delete(e.pointerId);clearTimeout(lpTimer);const g=gesture;if(!g)return;
  if(ED&&ED.down&&!ptrs.size){ED.down=0;ED.dirty=1;edLastGold=null}
  if(g.type==='pinch'||g.type==='none'||g.type==='paint'){gesture=ptrs.size?{type:'none'}:null;return}
  gesture=null;if(cancel)return;if(g.type==='pend')tap(e.clientX,e.clientY,g.mouse?g.btn:0,g.shift,g.mouse);else if(g.type==='box')boxSelect(g,g.shift)}
cv.addEventListener('pointerup',e=>endPtr(e,false));cv.addEventListener('pointercancel',e=>endPtr(e,true));
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{e.preventDefault();if(S)zoomAt(e.clientX,e.clientY,cam.z*Math.exp(-e.deltaY*.0015))},{passive:false});
let miniDrag=false;
function miniGo(e){const r=mini.getBoundingClientRect();centerOn((e.clientX-r.left)/r.width*WW,(e.clientY-r.top)/r.height*WH)}
mini.addEventListener('pointerdown',e=>{if(!S)return;miniDrag=true;try{mini.setPointerCapture(e.pointerId)}catch(_){}miniGo(e)});
mini.addEventListener('pointermove',e=>{if(miniDrag)miniGo(e)});
mini.addEventListener('pointerup',()=>miniDrag=false);mini.addEventListener('pointercancel',()=>miniDrag=false);
const keys=new Set();
addEventListener('keydown',e=>{if(ED&&S){const k=e.key.toLowerCase();if(['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'].includes(k)){keys.add(k);e.preventDefault()}return}
  if(RP&&S){const k=e.key.toLowerCase();if(k==='escape')rpExit();else if(k===' '){e.preventDefault();el.rpPlay.click()}else if(['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'].includes(k)){keys.add(k);e.preventDefault()}return}
  if(!running||!S||e.target.tagName==='INPUT')return;const k=e.key.toLowerCase();
  if(k==='escape'){if(placing)placing=null;else if(cmdMode)cmdMode=null;else if(retreat)retreat=false;else if(paused||!ovPause.hidden)resume();else sel=new Set();panelSig='';return}
  if(k==='p'){paused||!ovPause.hidden?resume():pause();return}if(paused)return;
  const dg=/^Digit[123]$/.test(e.code)?+e.code[5]-1:-1;if(dg>=0){e.preventDefault();if(e.ctrlKey||e.metaKey||e.shiftKey)setGroup(dg);else useGroup(dg);return}
  if(['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'].includes(k)){keys.add(k);e.preventDefault()}
  if(k==='h')goKeep();if(k==='.')idleWorker();if(k==='q')selectArmy();if(k==='g'){const h=selUnits().find(u=>isHero(u.type));if(h)doCry(h)}if(k==='f'&&selUnits().length){formOn=!formOn;toast(formOn?'الجيش يمشي بصفوف':'طفّيت الصفوف');panelSig=''}});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>keys.clear());
function keyPan(dt){if(!keys.size)return;const s=720*dt/cam.z;if(keys.has('arrowleft')||keys.has('a'))cam.x-=s;if(keys.has('arrowright')||keys.has('d'))cam.x+=s;if(keys.has('arrowup')||keys.has('w'))cam.y-=s;if(keys.has('arrowdown')||keys.has('s'))cam.y+=s;clampCam()}
function goKeep(){const k=myBlds('keep')[0]||nearestBld(ME,WW/2,WH/2);if(k)centerOn(k.x,k.y)}
function idleWorker(){if(!idleList.length){toast('كل العمّال شغّالين');return}const u=idleList[idleI++%idleList.length];selectOnly(u);centerOn(u.x,u.y);sfx('sel')}
function selectArmy(){const a=myUnits().filter(e=>e.type!=='worker'&&!e.nav);if(!a.length){toast('ما عندك جيش، ابنِ ثكنة ودرّب رمّاحين ورماة');return}sel=new Set(a.map(e=>e.id));retreat=false;placing=null;panelSig='';sfx('sel')}
function doCry(h){const A=ABIL[h.type];if(h.cry>S.t){toast(`«${A.n}» ترجع بعد ${Math.ceil(h.cry-S.t)} ثانية`,'bad');return}const r=act({c:'abil',id:h.id});if(ROLE==='guest'){h.cry=S.t+A.cd;addFx('cry',h.x,h.y)}panelSig=''}
$('#bIdle').onclick=()=>{audio();if(running&&!paused)idleWorker()};
$('#bArmy').onclick=()=>{audio();if(running&&!paused)selectArmy()};
$('#pClose').onclick=()=>{placing=null;retreat=false;cmdMode=null;sel=new Set();panelSig=''};
el.pRow.addEventListener('click',ev=>{const b=ev.target.closest('[data-a]');if(!b||!running||paused)return;audio();const a=b.dataset.a,t=b.dataset.t,list=selList(),e=list[0];
  if(a==='build'){const d=BLDS[t],c=bc(ME,t);if(!reqOk(ME,t))toast(`لازم تبني ${BLDS[d.req].n} أول`,'bad');else if(!afford(ME,c))toast(lack(c),'bad');else startPlacing(t)}
  else if(a==='train'){const u=UNITS[t],c=uc(ME,t);if(!reqOk(ME,t))toast(`لازم تبني ${BLDS[u.req].n} أول`,'bad');else if(isHero(t)&&heroBusy(ME))toast('تقدر يكون عندك بطل واحد بس، وإذا طاح تدرّب غيره','bad');else if(e.q.length>=5)toast('الطابور مليان، استنّى شوي','bad');else if(!afford(ME,c))toast(lack(c),'bad');else{act({c:'train',b:e.id,t});sfx('ok')}}
  else if(a==='unload'){const ss=list.filter(u=>u.type==='transport'&&cargoN(u));if(!ss.length)toast('السفينة فاضية. اختر جيش واضغط عليها يركبون','bad');else ss.forEach(s=>act({c:'unload',id:s.id}))}
  else if(a==='form'){formOn=!formOn;toast(formOn?'الجيش يمشي بصفوف: القريب قدّام والرماة ورا':'طفّيت الصفوف')}
  else if(a==='patrol'){cmdMode=cmdMode==='patrol'?null:'patrol';if(cmdMode)toast('اضغط بالخريطة وين يروحون بالدورية')}
  else if(a==='guard'){cmdMode=cmdMode==='guard'?null:'guard';if(cmdMode)toast('اضغط على اللي تبيهم يحمونه')}
  else if(a==='res'){const lv=S.up[ME][t];if(lv>=2)toast('هذي الترقية كاملة');else if(e.q.length)toast('الحدّاد مشغول بترقية ثانية','bad');else if(upBusy(ME,t))toast('هذي الترقية شغّالة بحدّاد ثاني','bad');else if(!afford(ME,UPG[t].cost[lv]))toast(lack(UPG[t].cost[lv]),'bad');else{act({c:'train',b:e.id,t});sfx('ok')}}
  else if(a==='unq')act({c:'unq',b:e.id,i:+b.dataset.i});
  else if(a==='only')sel=new Set(list.filter(u=>u.type===t).map(u=>u.id));
  else if(a==='stop')act({c:'stop',ids:list.filter(u=>u.k==='u'&&u.team===ME).map(u=>u.id)});
  else if(a==='retreat'){retreat=!retreat;if(retreat)toast('اضغط بالأرض وين ينسحبون')}
  else if(a==='place')confirmPlace();
  else if(a==='unplace')placing=null;
  else if(a==='selb'){const x=S.ents.get(+b.dataset.i);if(x){selectOnly(x);centerOn(x.x,x.y)}}
  else if(a==='cry'){const h=list.find(u=>isHero(u.type));if(h)doCry(h)}
  else if(a==='trade'){const g=t==='fg'?'food':'gold',v=mkPrice(ME,t);if(S.res[ME][g]<100)toast(`ما عندك ١٠٠ ${RN[g]}`,'bad');else{act({c:'trade',b:e.id,d:t});if(ROLE==='guest')mkOf(ME)[t==='fg'?'a':'b']*=.92;toast(`بدّلت ١٠٠ ${RN[g]} بـ ${arN(v)} ${RN[t==='fg'?'gold':'food']}`,'good');sfx('loot')}}
  else if(a==='explore'){act({c:'explore',ids:list.filter(u=>u.type==='scout'&&u.team===ME).map(u=>u.id)});toast('الكشّاف بيلف الخريطة لحاله')}
  else if(a==='route'){act({c:'route',ids:list.filter(u=>u.type==='trader'&&u.team===ME).map(u=>u.id)})}
  else if(a==='gift'){const al=allyOf(ME);if(al<0)toast('ما عندك حليف','bad');else if(S.res[ME][t]<100)toast(`ما عندك ١٠٠ ${RN[t]}`,'bad');else{act({c:'gift',to:al,r:t});toast(`أرسلت ١٠٠ ${RN[t]} لحليفك`,'good');sfx('ok')}}
  panelSig='';panelUpdate()});

// ================= tutorial =================
const nearRes=t=>{const k=myBlds('keep')[0];return k&&nearestRes(t,k.x,k.y,40*TS)};
const TUT=[
  {t:'هذي قلعتك، وحولها خمس عمّال. اضغط على أي عامل تختاره.',ok:()=>selUnits().some(u=>u.type==='worker'),tg:()=>myUnits('worker')[0]},
  {t:'الحين اضغط على نخلة. العامل يروح يجمع تمر، ويرجع فيه للقلعة.',ok:()=>myUnits('worker').some(u=>(u.st==='gather'||u.st==='ret')&&u.rt==='food'),tg:()=>nearRes('food')},
  {t:'اختر عامل ثاني، واضغط على منجم الذهب اللي عليه السهم.',ok:()=>myUnits('worker').some(u=>(u.st==='gather'||u.st==='ret')&&u.rt==='gold'),tg:()=>nearRes('gold')},
  {t:'اضغط على القلعة، وبعدين اضغط «عامل» تحت عشان تدرّب عامل جديد.',ok:()=>S.stats[ME].trained>0||myBlds('keep').some(b=>b.q.length),tg:()=>myBlds('keep')[0]},
  {t:'كل عامل وجندي ياخذ من السكان. اختر عامل واضغط «بيت شعر»، حطه بمكان أخضر واضغط «ابنِ هنا».',ok:()=>myBlds('house').length>0,tg:()=>selUnits().some(u=>u.type==='worker')?null:myUnits('worker')[0]},
  {t:'وهو يبني، تقدر تحط له مبنى ثاني: يخلص الأول ويروح للثاني. ابنِ «ثكنة» عشان تدرّب جيش.',ok:()=>myBlds('barracks').length>0,tg:()=>selUnits().some(u=>u.type==='worker')?null:myUnits('worker').find(u=>u.st==='build')||myUnits('worker')[0]},
  {t:'استنّ لين تخلص الثكنة، وبعدين اضغط عليها ودرّب ٣ رمّاحين.',ok:()=>myUnits('spear').length+myBlds('barracks').reduce((a,b)=>a+b.q.filter(q=>q==='spear').length,0)>=3,tg:()=>myBlds('barracks')[0]},
  {t:'اضغط زر الجيش فوق تختار جيشك كله، وبعدين اضغط مطوّل على زر 1 تحت يسار الشاشة تحفظه بمجموعة.',ok:()=>grpUnits(0).length>0,hl:()=>selUnits().some(u=>u.type!=='worker')?'#groups .gb':'#bArmy'},
  {t:'ممتاز! أي وقت تضغط زر 1 يرجع لك نفس الجيش. العدو الأحمر بالزاوية الثانية، وبيبدأ يجهّز جيشه الحين. ابنِ واجمع، واهدم قلعته.',ok:null}
];
function tutStep(){return S&&S.tut&&S.tut.i<TUT.length?TUT[S.tut.i]:null}
function tutTarget(){const s=tutStep();if(!s||!s.tg||!running)return null;const e=s.tg();return e&&S.ents.has(e.id)&&seenE(e)?e:null}
function tutTick(){const s=tutStep();if(!s||!s.ok)return;if(s.ok()){S.tut.i++;sfx('done');tutUI();if(!TUT[S.tut.i].ok)tutDone(false)}}
function tutDone(skip){if(!skip)ach('tut');const ai=S.ai[1];if(ai&&ai.passive){ai.passive=false;ai.next=S.t+DIFF[S.diff].first}S.storm={at:S.t+240,until:S.t+268,w:0};S.carv={next:S.t+110};prefs.tut=1;store.set(PREF,prefs);
  if(skip){S.tut=null;tutUI()}else setTimeout(()=>{if(S&&S.tut&&S.tut.i>=TUT.length-1){S.tut=null;tutUI()}},14000)}
let hlEl=null;
function tutUI(){const s=tutStep();el.coach.hidden=!s;if(hlEl){hlEl.classList.remove('pulse');hlEl=null}
  if(!s)return;el.cText.textContent=s.t;el.cStep.textContent=`الدرس ${S.tut.i+1} من ${TUT.length}`;el.cOk.hidden=!!s.ok;$('#cSkip').hidden=!s.ok;
  if(s.hl){hlEl=document.querySelector(s.hl());if(hlEl)hlEl.classList.add('pulse')}
  const tg=s.tg&&s.tg();if(tg&&running&&!onScreen(tg.x,tg.y))centerOn(tg.x,tg.y)}
$('#cSkip').onclick=()=>{if(S&&S.tut){tutDone(true);toast('طفّيت الدرس. العدو بدأ يجهّز جيشه')}};
el.cOk.onclick=()=>{if(S){S.tut=null;tutUI()}};

// ================= online (host runs the battle, guest sees and sends orders) =================
const ST=['idle','move','amove','atk','gather','ret','build','board','heal','trade'];
let snapT=0,snapAt=0,peerT=0,hbT=0,netWait=false,needCenter=false,visG=null,joinT=0;
function netSend(o){if(ROLE==='guest')o.cid=CID;window.RimalNet&&RimalNet.send(o)}
const joinMsg=()=>({k:'join',name:(prefs.name||'').slice(0,16),tribe:prefs.tribe,rk:rankOf(prefs.ow||0),col:prefs.col|0,emb:myEmb(),hl:hlvOf(prefs.hx)});
const peerMe=(p,m)=>{p.col=clamp(m.col|0,0,COLS.length-1);p.emb=clamp(m.emb|0,0,EMBS.length-1);p.hl=clamp(m.hl|0,1,10)};
function rankLine(){const w=prefs.ow||0,r=rankOf(w),nx=RANKS[r+1];return `رتبتك: <b>${RANKS[r][1]}</b> · ${arN(w)} انتصار أونلاين${nx?` · باقي ${arN(nx[0]-w)} وتصير «${nx[1]}»`:''}`}
const PK=['arrow','stone','jav','sling'];
function b64(u8){let s='';for(let i=0;i<u8.length;i+=8192)s+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));return btoa(s)}
function unb64(s){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
function startMsg(p){const R=[];for(const e of S.ents.values())if(e.k==='r')R.push([e.id,e.type==='gold'?1:0,e.tx,e.ty,e.amt,e.mamt]);EVQ[p.team]=[];
  for(const e of S.ents.values())if(e.k==='b'&&e.sg)e.sg&=~(1<<p.team);
  return{k:'start',to:p.cid,w:MW,map:S.map,sym:S.sym,diff:S.diff,mode:S.mode,teams:S.teams,ally:S.ally,me:p.team,theme:S.theme,tribe:S.tribe,nm:S.nm||null,np:S.np||2,terr:b64(terr),res:R,t:+S.t.toFixed(2),seed:S.seed,fln:S.fl?S.fl.n:0,sea:S.sea?1:0,col:S.col,emb:S.emb,hl:S.hl,hr:rankOf(prefs.ow||0)}}
function hostSnaps(){NRL=NRL.filter(a=>S.t-a[6]<4);const R=[];for(const id of rDirty){const r=S.ents.get(id);R.push([id,r?r.amt:0])}rDirty.clear();for(const p of PEERS.values())if(p.team!=null&&!p.ai)netSend(snapMsg(p,R))}
function snapMsg(p,R){const G=p.team,bit=1<<G;if(!visG||visG.length!==MW*MH)visG=new Uint8Array(MW*MH);if(S.dead.includes(G))visG.fill(1);else visFor(t=>t>=0&&t<NEU&&S.ally[t]===S.ally[G],visG);
  const U=[],B=[],P=[],vi=(x,y)=>visG[idx(clamp(tl(x),0,MW-1),clamp(tl(y),0,MH-1))];
  for(const e of S.ents.values()){const own=e.team===G;
    if(e.k==='u'){if(!own&&!vi(e.x,e.y))continue;U.push([e.id,UT.indexOf(e.type),e.team,Math.round(e.x),Math.round(e.y),Math.ceil(e.hp),Math.round(e.ang*100),(e.mv?1:0)|(e.work?2:0)|(e.atk>0?4:0)|(e.hit>0?8:0)|(e.buff>S.t?16:0)|(e.carry?32:0)|(e.ct==='gold'?64:0)|((e.lv||0)<<7),own?ST.indexOf(e.st):0,own&&isHero(e.type)?Math.max(0,Math.ceil((e.cry||0)-S.t)):0,own&&e.type==='transport'?cargoN(e):0])}
    else if(e.k==='b'){if(!own&&!(e.sg&bit)){for(let y=e.ty;y<e.ty+e.h&&!(e.sg&bit);y++)for(let x=e.tx;x<e.tx+e.w;x++)if(visG[idx(x,y)]){e.sg=(e.sg|0)|bit;break}if(!(e.sg&bit))continue}
      B.push([e.id,BT.indexOf(e.type),e.team,e.tx,e.ty,Math.ceil(e.hp),e.done?1000:Math.floor(e.prog*1000),own?e.q:0,own?Math.round(e.qt*10):0,own&&e.rally?[Math.round(e.rally.x),Math.round(e.rally.y)]:0,e.type==='wonder'&&e.wt?Math.round(e.wt):0])}}
  for(const q of S.proj)if(q.team===G||vi(q.sx,q.sy)||vi(q.tx,q.ty))P.push([Math.max(0,PK.indexOf(q.k)),Math.round(q.sx),Math.round(q.sy),Math.round(q.tx),Math.round(q.ty),+q.t.toFixed(2),+q.dur.toFixed(2),q.team]);
  return{k:'s',t:+S.t.toFixed(2),res:[Math.floor(S.res[G].food),Math.floor(S.res[G].gold)],pop:[POP[G].u,POP[G].c],up:S.up[G],U,B,R,P,st:S.storm?[S.storm.at,S.storm.until]:0,ev:(EVQ[G]||[]).splice(0),ov:S.over?S.win:null,qt:S.qt?1:0,stt:S.over?S.stats[G]:0,ch:S.over?S.ch||0:0,mk:S.mk?S.mk[G]:0,fl:S.fl?[S.fl.n,S.fl.on?1:0,Math.round(S.fl.until)]:0,nr:NRL.map(a=>a.slice(0,6)),dp:dipMode()?[S.ally.slice(0,4),S.tr?S.tr.map(v=>Math.round(v)):0]:0,to:p.cid}}
function hostEnd(){const R=[];for(const id of rDirty){const r=S.ents.get(id);R.push([id,r?r.amt:0])}rDirty.clear();const ms=[...PEERS.values()].filter(p=>p.team!=null).map(p=>snapMsg(p,R));for(let i=0;i<3;i++)setTimeout(()=>ms.forEach(netSend),i*400)}
function onNet(kind,m){
  if(kind==='status'){netStatus(m);return}
  if(kind==='code'){$('#oNum').textContent=m;$('#oCode').hidden=false;$('#oJoin').hidden=true;lobbyOn=NET4(prefs.net);$('#lobby').hidden=!lobbyOn;if(lobbyOn)lobbyUI();return}
  if(kind!=='msg'||!m)return;
  if(ROLE==='host'){if(!m.cid)return;
    if(m.k==='join'){hostJoin(m);return}
    const p=PEERS.get(m.cid);if(!p||p.team==null)return;p.t=peerT=performance.now();
    if(p.ai&&S&&!S.over&&running){p.ai=0;setRoles();noteAll(`رجع اتصال ${p.name}`,'good')}
    if(m.k==='cmd'&&S&&NETM[S.mode]&&!S.over)applyCmd(p.team,m.c);
  }else if(ROLE==='guest'){if(m.to&&m.to!==CID)return;peerT=performance.now();
    if(m.k==='start')guestStart(m);else if(m.k==='s'&&S&&NETM[S.mode])guestSnap(m);
    else if(m.k==='lobby'&&!running)guestLobby(m);
    else if(m.k==='full'&&!running){oStat.textContent=m.why==='started'?'المعركة بدأت بهالغرفة، اطلب من صاحبك يسوّي غرفة جديدة.':'الغرفة مليانة، فيها ٤ لاعبين.';leaveNet()}
  }}
function hostJoin(m){const cid=m.cid,name=String(m.name||'').trim().slice(0,16),now=performance.now();let p=PEERS.get(cid);
  if(NET4(prefs.net)){
    if(S&&NET4(S.mode)&&!S.over&&running&&!lobbyOn){if(!p||p.team==null){netSend({k:'full',to:cid,why:'started'});return}
      p.t=now;if(p.ai){p.ai=0;setRoles();noteAll(`رجع اتصال ${p.name}`,'good')}netSend(startMsg(p));return}
    if(!lobbyOn)return;
    if(!p){if(PEERS.size>=3){netSend({k:'full',to:cid});return}p={cid,name:name||`لاعب ${arN(PEERS.size+2)}`,tribe:m.tribe,t:now,team:null,ai:0,rk:clamp(m.rk|0,0,RANKS.length-1)};peerMe(p,m);PEERS.set(cid,p);sfx('done')}
    else{if(name)p.name=name;p.tribe=m.tribe;p.t=now;p.rk=clamp(m.rk|0,0,RANKS.length-1);peerMe(p,m)}
    lobbyUI();netSend(lobbyMsg());return}
  const nm=prefs.net==='coop'?'coop':'online',G=nm==='coop'?3:1;
  if(S&&S.mode===nm&&!S.over&&running&&p==null){for(const q of PEERS.values())if(now-q.t<12000){netSend({k:'full',to:cid,why:'started'});return}}
  if(!p){PEERS.clear();p={cid,name:name||'صاحبك',tribe:m.tribe,t:now,team:G,ai:0,rk:clamp(m.rk|0,0,RANKS.length-1)};PEERS.set(cid,p)}peerMe(p,m);p.t=peerT=now;
  if(!S||S.mode!==nm||S.over){const tr=[prefs.tribe];tr[G]=m.tribe;const cols=[prefs.col|0],embs=[myEmb()],hls=[hlvOf(prefs.hx)];cols[G]=p.col;embs[G]=p.emb;hls[G]=p.hl;newGame({diff:nm==='coop'?prefs.diff:'normal',mode:nm,map:prefs.map,theme:prefs.theme,tribes:tr,cols,embs,hls});S.np=2;begin()}
  netWait=false;netSend(startMsg(p));snapT=0;toast(`دخل ${p.name} (${RANKS[p.rk||0][1]})! المعركة بدأت`,'good');sfx('done')}
function lobbyMsg(){return{k:'lobby',mode:prefs.net,list:[prefs.name||'صاحب الغرفة',...[...PEERS.values()].map(p=>p.name)],rk:[rankOf(prefs.ow||0),...[...PEERS.values()].map(p=>p.rk||0)]}}
function lobbyHtml(list,rk){const n=list.length;return list.map((s,i)=>`<li><b>${esc(s)}</b>${i===0?' <small>(صاحب الغرفة)</small>':''} <small class="rk">${RANKS[clamp((rk||[])[i]|0,0,RANKS.length-1)][1]}</small></li>`).join('')+Array.from({length:4-n},()=>'<li class="muted">مقعد فاضي، يلعب فيه الكمبيوتر</li>').join('')}
function lobbyUI(){const now=performance.now();for(const[c,p]of PEERS)if(now-p.t>14000){PEERS.delete(c)}
  const LM=lobbyMsg(),l=LM.list;$('#lList').innerHTML=lobbyHtml(l,LM.rk);$('#lGo').hidden=false;$('#lGo').disabled=l.length<2;
  oStat.textContent=l.length<2?'ننتظر أصحابك يدخلون الرقم…':l.length<4?`دخل ${arN(l.length-1)} من ٣. تقدر تبدأ الحين أو تنتظر الباقين.`:'الغرفة كاملة! ابدأ المعركة.'}
function guestLobby(m){show(ovOnline);$('#oCode').hidden=false;$('#oJoin').hidden=true;$('#oNum').textContent=RimalNet.code||'';$('#lobby').hidden=false;$('#lGo').hidden=true;$('#lList').innerHTML=lobbyHtml(m.list||[],m.rk);
  oStat.textContent=`دخلت الغرفة (${m.mode==='team4'?'٢ ضد ٢':'الكل ضد الكل'}). ننتظر صاحب الغرفة يبدأ المعركة…`}
function lobbyStart(){if(!lobbyOn)return;lobbyUI();const ps=[...PEERS.values()];if(!ps.length)return;const mode=prefs.net,sl=SLOTS[mode];
  ps.forEach((p,i)=>{p.team=sl[i];p.ai=0;p.t=performance.now()});const tr=[prefs.tribe],nm=[prefs.name||'صاحب الغرفة'],cols=[prefs.col|0],embs=[myEmb()],hls=[hlvOf(prefs.hx)];for(const p of ps){tr[p.team]=p.tribe;nm[p.team]=p.name;cols[p.team]=p.col;embs[p.team]=p.emb;hls[p.team]=p.hl}
  lobbyOn=false;newGame({diff:prefs.diff,mode,map:prefs.map==='s'?'m':prefs.map,theme:prefs.theme,tribes:tr,cols,embs,hls});S.nm=nm;S.np=1+ps.length;peerT=performance.now();
  begin();for(const p of ps)netSend(startMsg(p));snapT=0;toast(`بدأت المعركة! ${arN(S.np)} لاعبين`,'good');sfx('done')}
function guestStart(m){ME=m.me||1;rpOff();REC=null;alloc(m.w);terr.set(unb64(m.terr));
  let ally=m.ally;if(!ally){ally=new Array(NEU+1).fill(-1);ally[0]=0;ally[1]=1;ally[NEU]=99}
  S={v:2,sea:m.sea?1:0,col:m.col||[0,1,2,3],emb:m.emb||[0,0,0,0],hl:m.hl||[1,1,1,1],mode:m.mode||'online',diff:m.diff,map:m.map,sym:m.sym,theme:m.theme||'desert',camp:null,seed:m.seed||0,fl:{n:m.fln||0,on:0},teams:m.teams||[0,1],ally,dead:[],t:m.t,nextId:0,res:[],stats:[],up:[],ents:new Map(),proj:[],explored:new Uint8Array(MW*MH),ai:{},over:false,storm:null,carv:null,tut:null,
    tribe:m.tribe||['badia','badia','badia','badia'],nm:m.nm||null,np:m.np||2,daily:null,cmap:null};
  for(let t=0;t<4;t++){S.res[t]={food:0,gold:0};S.stats[t]=mkStats();S.up[t]={melee:0,ranged:0,armor:0,gather:0}}
  applyCols(S.col,S.emb);setRoles();aiTeams=[];rebuildBlk();
  for(const r of m.res){const w=r[1]?2:1,e={k:'r',id:r[0],type:r[1]?'gold':'food',team:-1,tx:r[2],ty:r[3],w,h:w,x:(r[2]+w/2)*TS,y:(r[3]+w/2)*TS,amt:r[4],mamt:r[5],hp:1,mhp:1};S.ents.set(e.id,e);markRect(e,2)}
  makeIcons();GRP=[[],[],[]];afterLoad();snapAt=performance.now();needCenter=true;begin();toast(`دخلت! المعركة بدأت. رتبة صاحب الغرفة: ${RANKS[clamp(m.hr|0,0,RANKS.length-1)][1]}`,'good')}
function guestSnap(m){
  S.t=m.t;S.res[ME].food=m.res[0];S.res[ME].gold=m.res[1];if(m.dp){for(let t=0;t<4;t++)S.ally[t]=m.dp[0][t];S.tr=m.dp[1]||null}S.up[ME]=m.up;if(m.mk)Object.assign(mkOf(ME),m.mk);
  if(m.fl&&S.fl){let ch=false;while(S.fl.n<m.fl[0]){S.fl.n++;floodGrow(S.fl.n,false);ch=true}S.fl.on=m.fl[1];S.fl.until=m.fl[2];if(ch){prepTerrain(true);prepMini()}}
  for(const a of m.nr||[])if(!S.ents.has(a[0])){const type=['food','gold','meat'][a[1]]||'food',w=type==='gold'?2:1,e={k:'r',id:a[0],type,team:-1,tx:a[2],ty:a[3],w,h:w,x:(a[2]+w/2)*TS,y:(a[3]+w/2)*TS,amt:a[4],mamt:a[5],hp:1,mhp:1};S.ents.set(e.id,e);if(type!=='meat')markRect(e,2)}S.storm=m.st?{at:m.st[0],until:m.st[1]}:null;
  const keep=new Set();
  for(const a of m.U){let e=S.ents.get(a[0]);const type=UT[a[1]];
    if(!e||e.k!=='u'){e={k:'u',id:a[0],type,team:a[2],x:a[3],y:a[4],sx:a[3],sy:a[4],ex:a[3],ey:a[4],hp:a[5],mhp:Math.round(UNITS[type].hp*(isHero(type)?heroK(a[2]):1)),ang:0,an:0,st:'idle',carry:0,ct:'',mv:false,work:false,atk:0,hit:0,buff:0,cry:0,cd:1,bq:[],nav:!!UNITS[type].naval,cg:0};S.ents.set(e.id,e)}
    else{e.sx=e.x;e.sy=e.y;e.ex=a[3];e.ey=a[4]}
    e.hp=a[5];e.ang=a[6]/100;const f=a[7];e.mv=!!(f&1);e.work=!!(f&2);if(f&4&&e.atk<=0)e.atk=e.type==='cata'?.45:.25;if(f&8)e.hit=.12;e.buff=f&16?S.t+1:0;e.carry=f&32?1:0;e.ct=f&64?'gold':'food';const lv=(f>>7)&3;if(lv!==(e.lv||0)){e.lv=lv;e.mhp=Math.round(UNITS[type].hp*(1+.1*lv)*(isHero(type)?heroK(e.team):1))}e.st=ST[a[8]]||'idle';e.cry=S.t+a[9];e.cg=a[10]||0;keep.add(e.id)}
  for(const a of m.B){let e=S.ents.get(a[0]);const type=BT[a[1]],d=BLDS[type];
    if(!e||e.k!=='b'){e={k:'b',id:a[0],type,team:a[2],tx:a[3],ty:a[4],w:d.w,h:d.h,x:(a[3]+d.w/2)*TS,y:(a[4]+d.h/2)*TS,hp:a[5],mhp:d.hp,done:false,prog:0,q:[],qt:0,rally:null,cd:0,hit:0,sn:true};S.ents.set(e.id,e);markRect(e,2);wallMark(e,true)}
    if(a[5]<e.hp)e.hit=.12;const was=e.done;e.hp=a[5];e.done=a[6]>=1000;e.prog=a[6]/1000;e.sn=true;if(a[7])e.q=a[7];e.qt=a[8]/10;if(a[9])e.rally={x:a[9][0],y:a[9][1]};e.wt=a[10]||0;if(e.done&&!was){panelSig='';if(d.soft)wallMark(e,true);if(type==='port'&&e.team===ME)ach('port')}keep.add(e.id)}
  for(const e of[...S.ents.values()]){if(e.k==='r'||keep.has(e.id))continue;S.ents.delete(e.id);sel.delete(e.id);
    if(e.k==='b'){markRect(e,0);wallMark(e,false);if(friendly(e.team)||visAt(e)){addFx('rubble',e.x,e.y,{s:e.w});if(REC)REC.d.push(Math.round(e.x),Math.round(e.y),3);if(onScreen(e.x,e.y))sfx('boom')}}
    else if(friendly(e.team)||e.hp<e.mhp*.35){addFx('death',e.x,e.y,{team:e.team});if(REC&&e.type!=='carv')REC.d.push(Math.round(e.x),Math.round(e.y),1)}}
  for(const[id,amt]of m.R){const r=S.ents.get(id);if(!r||r.k!=='r')continue;if(amt<=0)deplete(r);else r.amt=amt}
  S.proj=m.P.map(p=>({k:PK[p[0]]||'arrow',sx:p[1],sy:p[2],tx:p[3],ty:p[4],t:p[5],dur:p[6],team:p[7]}));
  for(const[msg,kind,go,snd]of m.ev){toast(msg,kind,go||undefined);if(snd)sfx(snd);if(kind==='ping'&&go){const k=Object.keys(PMSG).find(q=>msg.endsWith(PMSG[q]))||'warn';showPing(PCOL[k]?k:'atk',go[0],go[1])}if(snd==='alert'||snd==='drum')buzz([90,60,90])}
  POP[ME].u=m.pop[0];POP[ME].c=m.pop[1];snapAt=performance.now();if(needCenter){needCenter=false;goKeep()}
  if(m.ov!==null&&m.ov!==undefined&&!S.over){S.over=true;S.win=m.ov;S.qt=m.qt?'peer':0;if(m.stt)S.stats[ME]=m.stt;if(m.ch)S.ch=m.ch;endGame(S.win===S.ally[ME])}}
function guestTick(rdt){const k=Math.min(1,(performance.now()-snapAt)/210);
  for(const e of S.ents.values()){if(e.k==='u'&&e.ex!==undefined){e.x=e.sx+(e.ex-e.sx)*k;e.y=e.sy+(e.ey-e.sy)*k;if(e.mv)e.an+=rdt*11;if(e.atk>0)e.atk-=rdt}if(e.hit>0)e.hit-=rdt}
  for(const p of S.proj)p.t+=rdt/p.dur;S.proj=S.proj.filter(p=>p.t<1);
  visT-=rdt;if(visT<=0){visT=.2;computeVis()}
  hbT-=rdt;if(hbT<=0){hbT=2;netSend({k:'hb'})}}
function netWatch(){const now=performance.now(),gap=now-peerT;
  if(ROLE==='host'&&NET4(S.mode)){for(const p of PEERS.values())if(p.team!=null&&!p.ai&&now-p.t>15000&&!S.dead.includes(p.team)){p.ai=1;setRoles();noteAll(`انقطع اتصال ${p.name}، والكمبيوتر يكمّل اللعب لين يرجع الاتصال`,'bad')}return}
  if(ROLE==='host'){const w=gap>9000&&!S.dead.includes(GT());if(w!==netWait){netWait=w;netBar(w?'صاحبك انقطع… ننتظره يرجع':'')}}
  else if(ROLE==='guest'){netBar(gap>5000?'الاتصال ضعيف… نحاول نوصل':'');if(gap>12000&&now-joinT>6000){joinT=now;netSend(joinMsg())}}}
function netBar(t){if(el.netBar.textContent!==t){el.netBar.textContent=t;el.netBar.hidden=!t}}
const ovOnline=$('#ovOnline'),oStat=$('#oStat');
function netStatus(s){if(!ovOnline.hidden||s==='offline')oStat.textContent={connecting:'نتصل بالسيرفر…',online:ROLE==='host'?'ننتظر صاحبك يدخل الرقم…':'لقينا السيرفر، ندوّر على الغرفة…',offline:'ما قدرنا نتصل بالسيرفر. تأكد من النت، وإذا فاتح اللعبة من داخل Claude افتحها من رابط موقعك.',lost:'انقطع الاتصال، نحاول نرجع…'}[s]||'';
  if(s==='online'&&ROLE==='guest'){joinT=performance.now();netSend(joinMsg())}}
const OINFO={online:'أنت وصاحبك، واحد ضد واحد.',coop:'أنت وصاحبك بفريق واحد، ضد اثنين يلعبهم الكمبيوتر.',ffa4:'لين ٤ لاعبين، كل واحد لحاله. المقاعد الفاضية يلعب فيها الكمبيوتر.',team4:'لين ٤ لاعبين بفريقين: أول واحد يدخل يكون ضدك، والثاني معك، والثالث ضدك.'};
function openOnline(){syncOpts();show(ovOnline);$('#oRank').innerHTML=rankLine();$('#oCode').hidden=true;$('#oJoin').hidden=false;$('#lobby').hidden=true;oStat.textContent='';$('#oIn').value='';$('#oName').value=prefs.name||''}
function leaveNet(){if(window.RimalNet)RimalNet.stop();ROLE='solo';ME=0;netWait=false;netBar('');HUM=[0];PEERS.clear();lobbyOn=false;clearInterval(netTimer);netTimer=0}
function netTick(){if(ROLE==='host'&&lobbyOn&&!ovOnline.hidden){const n=PEERS.size;lobbyUI();if(PEERS.size!==n)netSend(lobbyMsg())}
  if(ROLE==='guest'&&!running&&RimalNet.c)netSend(joinMsg())}
$('#oName').addEventListener('input',e=>{prefs.name=e.target.value.trim().slice(0,16);store.set(PREF,prefs)});
$('#lGo').onclick=()=>{audio();lobbyStart()};
$('#bOnline').onclick=()=>{audio();if(!window.RimalNet||!('WebSocket'in window)){toast('اللعب أونلاين يحتاج متصفح أحدث','bad');return}openOnline()};
$('#oHost').onclick=()=>{audio();leaveNet();ROLE='host';ME=0;$('#oNum').textContent='…';RimalNet.host(onNet);peerT=performance.now();netTimer=setInterval(netTick,3000)};
$('#oGo').onclick=()=>{audio();const c=$('#oIn').value.replace(/[^0-9٠-٩]/g,'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));if(c.length!==5){oStat.textContent='الرقم لازم يكون ٥ خانات';return}leaveNet();ROLE='guest';ME=1;peerT=performance.now();RimalNet.join(c,onNet);netTimer=setInterval(netTick,3000)};
$('#oIn').addEventListener('keydown',e=>{if(e.key==='Enter')$('#oGo').click()});
$('#oBack').onclick=()=>{leaveNet();showStart()};

// ================= screens =================
const ovStart=$('#ovStart'),ovPause=$('#ovPause'),ovEnd=$('#ovEnd'),ovCamp=$('#ovCamp'),ovAch=$('#ovAch');
function show(ov){for(const o of[ovStart,ovPause,ovEnd,ovOnline,ovCamp,ovAch,$('#ovDaily'),$('#ovEd'),$('#ovGal'),$('#ovMe'),$('#ovWeek')])o.hidden=o!==ov}
function syncOpts(){if(!ovStart.hidden)survUI();$('#vSpeed').textContent='×'+prefs.speed;$('#vSound').textContent=prefs.sound?'شغّال':'طافي';$('#vVib').textContent=prefs.vib?'شغّال':'طافي';
  document.querySelectorAll('[data-d]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.d===prefs.diff));
  document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===prefs.mode));
  document.querySelectorAll('[data-s]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===prefs.map));
  document.querySelectorAll('[data-th]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.th===prefs.theme));
  document.querySelectorAll('[data-n]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.n===prefs.net));
  document.querySelectorAll('[data-tr]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tr===prefs.tribe));const T=TRIBES[prefs.tribe];$('#trInfo').textContent=T?T.d+'.':'كل معركة تطلع لك قبيلة عشوائية.';
  $('#bTut').classList.toggle('new',!prefs.tut)}
function showStart(){$('#bCont').hidden=!store.get(SAVE);syncOpts();instUI();$('#bCamp').classList.toggle('new',(prefs.campSeen||0)<2);dailyUI();wkUI();survUI();dqUI();$('#bAch').textContent=`إنجازاتك: ${ACH.filter(a=>AS.u[a[0]]).length} من ${ACH.length}`;show(ovStart)}
function pause(){if(!running||!S||S.over)return;syncOpts();ovPause.classList.toggle('net',ROLE!=='solo');if(ROLE==='solo'){paused=true;saveGame()}show(ovPause)}
function resume(){paused=false;show(null)}
function begin(){if(ROLE!=='guest'&&!S.ch&&!S.tut)chSample();dqSeen={};if(S.stats[ME])for(const D of DQ)if(D[3])dqSeen[D[0]]=S.stats[ME][D[3]]||0;rpOff();running=true;paused=false;show(null);el.toasts.innerHTML='';lastTop='';panelSig='';grpSig='';el.obj.dataset.t='';achNew=[];lootSeen=S.stats[ME].loot||0;sunkSeen=S.stats[ME].sunk||0;huntSeen=S.stats[ME].hunt||0;recStart();tutUI();saveGame()}
let lastWin=false;
function endGame(win){if(ROLE!=='guest'&&S.ch&&!S.over)chSample();S.over=true;running=false;store.del(SAVE);if(REC)recFrame();const st=S.stats[ME];if(hlEl){hlEl.classList.remove('pulse');hlEl=null}el.coach.hidden=true;el.obj.hidden=true;netBar('');lastWin=win;
  const M=S.mode,many=S.teams.length>2,C=S.camp&&CM(),T=fmtTime(S.t),CK=S.camp?CAMPS[S.camp.c||0]:null,WB=S.wby!=null;
  if(win){if(C&&ROLE==='solo'){prefs[CK.k]=Math.max(prefs[CK.k]||0,S.camp.i+1);store.set(PREF,prefs)}winAch(st)}
  heroXP(win);if(S.daily&&ROLE==='solo')dailyEnd(win);if(S.wk&&ROLE==='solo')wkEnd(win);if(M==='surv')survEnd();else if(!S.daily&&!S.wk)$('#eDaily').hidden=true;if(NET4(M)&&(S.np||0)>=4)ach('four');
  $('#eTitle').textContent=M==='surv'?'انتهى الصمود':C?(win?'نجحت المهمة!':'فشلت المهمة'):NET4(M)&&S.qt?'انتهت المعركة':win?'انتصرت!':'انهزمت';
  $('#eLead').textContent=C?(win?C.end:`${S.camp.why||'انهدمت مبانيك كلها.'} جرّب مرة ثانية، وشوف الإعادة تعرف وين صار الغلط.`):
    M==='surv'?`صمدت ${T} ووصلت الموجة ${arN(S.sv.n)}. ${S.svNew?'هذي أفضل نتيجة لك على هالصعوبة!':`أفضل نتيجة لك ${fmtTime(S.svBest)}.`}`:
    M==='coop'?(S.qt==='me'?'طلعت من المعركة.':S.qt==='peer'?'صاحبك طلع من المعركة، فانتهت.':win?`أنت وصاحبك هزمتوا الكمبيوتر في ${T}!`:`الكمبيوتر غلبكم بعد ${T}. جرّبوا مرة ثانية.`):
    WB?(win?`صمدت ${S.wby===ME?'عجيبتك':'عجيبة حليفك'} ١٠ دقايق، وانتصرت${S.wby===ME?'':'وا'} بعد ${T}!`:`عجيبة ${TEAM[S.wby].n} صمدت ١٠ دقايق، وخسرت المعركة. المرة الجاية اهدمها بسرعة.`):
    S.wk?(win?`خلصت ${WKS[S.wk.i].n} من بطولة الأسبوع في ${T}!`:'ما قدرت على هالمرحلة هالمرة. جرّب مرة ثانية، الخريطة نفسها.'):
    S.daily?(win?`خلصت تحدي اليوم في ${T}!`:`ما قدرت على تحدي اليوم هالمرة. جرّب مرة ثانية، الخريطة نفسها.`):
    M==='online'?(win?`غلبت صاحبك في ${T}! اطلب منه ثأر.`:`صاحبك غلبك هالمرة بعد ${T}. ردّ له الصاع.`):
    (M==='ffa4'||M==='team4')?(S.qt==='me'?'طلعت من الغرفة، فانتهت المعركة عند الكل.':S.qt==='peer'?'صاحب الغرفة طلع، فانتهت المعركة.':win?`انتصرت بالمعركة الأونلاين في ${T}!`:`خسرت هالمرة بعد ${T}. جرّبوا مرة ثانية.`):
    win?(many?`هزمت كل خصومك في ${T} على «${MODES[M].n}» والصعوبة «${DIFF[S.diff].n}».`:`هدمت مباني العدو كلها في ${T} على الصعوبة «${DIFF[S.diff].n}».`):`صمدت ${T}، بس انهدمت مبانيك كلها. جرّب مرة ثانية: ابنِ أبراج، وروح للحدّاد، ونوّع جيشك.`;
  $('#eStats').innerHTML=[['درّبت',st.trained],['قتلت',st.killed],['هدمت مباني',st.bk],['نهبت قوافل',st.loot||0],['جمعت تمر',st.food],['جمعت ذهب',st.gold]].map(([a,b])=>`<div><small>${a}</small><b>${b}</b></div>`).join('');
  const ea=$('#eAch');ea.hidden=!achNew.length;ea.innerHTML=achNew.length?`${MEDAL(true)}<span><b>${achNew.length>1?'إنجازات جديدة':'إنجاز جديد'}:</b> ${achNew.join('، ')}</span>`:'';
  $('#bAgain').textContent=C?(win?(S.camp.i<CK.m.length-1?'المهمة الجاية':'الحملة'):'عيد المهمة'):'العب مرة ثانية';
  if(S.rankUp)$('#eLead').textContent+=` وترقّيت لرتبة «${RANKS[S.rankUp][1]}»!`;
  chartUI();drawHeat();$('#bReplay').hidden=!REC||REC.f.length<3;const sr=$('#bShareRp');sr.hidden=!REC||REC.f.length<3||!!S.tut;sr.disabled=false;sr.textContent=SR_T;
  sfx(win?'win':'lose');show(ovEnd)}
const heroNext=()=>{const x=prefs.hx||0,L=hlvOf(x);return L>=10?'وصل لأعلى مستوى':`باقي ${arN(HLV[L]-x)} خبرة للمستوى ${arN(L+1)}`};
function heroXP(win){const he=$('#eHero');he.hidden=true;if(RP||S.tut||S.mode==='edit')return;const st=S.stats[ME];if(!st||!st.hh)return;
  const xp=Math.min(600,Math.round((st.hk||0)*8+(st.ab||0)*6+(heroOf(ME)?30:0)+(win?60:0)));if(xp<=0)return;const L0=hlvOf(prefs.hx);prefs.hx=(prefs.hx||0)+xp;store.set(PREF,prefs);const L1=hlvOf(prefs.hx);
  he.hidden=false;he.textContent=`بطلك كسب ${arN(xp)} خبرة${L1>L0?`، ووصل المستوى ${arN(L1)}!`:'.'} ${heroNext()}.`;if(L1>L0)he.classList.add('up');else he.classList.remove('up')}
const myEmb=()=>prefs.emb>=0?prefs.emb:TEMB[prefs.tribe]||0;
function meDraw(){const c=$('#meFlag'),g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,c.width,c.height);const col=Object.assign({},COLS[prefs.col|0],{e:myEmb()}),s=1.25;
  g.setTransform(s,0,0,s,c.width/2-48*s,c.height-102*s);BDRAW.keep(g,0,0,col,1.2);plaque(g,48,PLQ.keep,col);g.setTransform(1,0,0,1,0,0)}
function meUI(){const ci=prefs.col|0,e=prefs.emb==null?-1:prefs.emb;
  $('#meCols').innerHTML=COLS.map((k,i)=>`<button style="--sw:${k.m}" aria-pressed="${i===ci}" data-col="${i}" aria-label="${k.n}" title="${k.n}"></button>`).join('');
  $('#meEmb').innerHTML=[-1,...EMBS.keys()].map(i=>`<button data-emb="${i}" aria-pressed="${i===e}">${i<0?'حسب قبيلتك':EMBS[i]}</button>`).join('');
  const x=prefs.hx||0,L=hlvOf(x),f=L>=10?1:(x-HLV[L-1])/(HLV[L]-HLV[L-1]);
  $('#meHero').innerHTML=`<div class="hl"><b>المستوى ${arN(L)}</b><small>${arN(x)} خبرة · ${heroNext()}</small></div><span class="xpb"><i style="width:${Math.round(f*100)}%"></i></span><ul>${HPERK.map(([l,t])=>`<li class="${L>=l?'on':''}"><b>${arN(l)}</b><span>${t}</span></li>`).join('')}</ul><p class="small">كل مستوى يزيد صحة بطلك وهجومه ٤٪. ياخذ خبرة من كل عدو يقتله، وكل مرة يستخدم قدرته، وإذا بقى حي لين آخر المعركة.</p>`;meDraw()}
$('#bMe').onclick=()=>{audio();meUI();show($('#ovMe'))};
$('#meCols').onclick=e=>{const b=e.target.closest('[data-col]');if(!b)return;prefs.col=+b.dataset.col;store.set(PREF,prefs);applyCols(pickCols([prefs.col]),[myEmb()]);makeIcons();meUI()};
$('#meEmb').onclick=e=>{const b=e.target.closest('[data-emb]');if(!b)return;prefs.emb=+b.dataset.emb;store.set(PREF,prefs);applyCols(pickCols([prefs.col]),[myEmb()]);meUI()};
$('#meBack').onclick=()=>showStart();
const curOpts=()=>({diff:prefs.diff,mode:prefs.mode,map:prefs.map,theme:prefs.theme,tribes:[prefs.tribe]});
const sameOpts=()=>({diff:S.diff,mode:S.mode==='tut'||NETM[S.mode]||S.mode==='edit'?'duel':S.mode,map:S.map,theme:S.theme,camp:S.camp?S.camp.i:undefined,cc:S.camp?S.camp.c:0,tribes:[prefs.tribe],cmap:S.cmap||undefined,seed:S.daily?S.seed:undefined,daily:S.daily||undefined});
document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{prefs.diff=b.dataset.d;store.set(PREF,prefs);syncOpts()});
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{prefs.mode=b.dataset.m;store.set(PREF,prefs);syncOpts()});
document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{prefs.map=b.dataset.s;store.set(PREF,prefs);syncOpts()});
document.querySelectorAll('[data-th]').forEach(b=>b.onclick=()=>{prefs.theme=b.dataset.th;store.set(PREF,prefs);syncOpts()});
document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{prefs.net=b.dataset.n;store.set(PREF,prefs);syncOpts()});
document.querySelectorAll('[data-tr]').forEach(b=>b.onclick=()=>{prefs.tribe=b.dataset.tr;store.set(PREF,prefs);syncOpts()});
$('#bStart').onclick=()=>{audio();leaveNet();newGame(curOpts());begin()};
$('#bTut').onclick=()=>{audio();leaveNet();newGame({diff:'easy',mode:'tut',map:'s'});begin()};
$('#bCont').onclick=()=>{audio();leaveNet();if(load(store.get(SAVE)))begin();else{store.del(SAVE);showStart()}};
$('#bResume').onclick=resume;
$('#bRestart').onclick=()=>{newGame(sameOpts());begin()};
$('#bHome').onclick=()=>{
  if(ROLE==='host'&&S.mode==='coop'){S.qt='me';S.over=true;S.win=S.ally[1];hostEnd();endGame(false);return}
  if(ROLE==='host'&&NET4(S.mode)){S.qt='me';S.over=true;S.win=-2;hostEnd();endGame(false);return}
  if(ROLE==='guest'&&(S.mode==='coop'||NET4(S.mode))){act({c:'quit'});setTimeout(()=>{leaveNet();running=false;showStart()},500);return}
  if(ROLE!=='solo'){act({c:'quit'});return}saveGame();running=false;paused=false;showStart()};
$('#bAgain').onclick=()=>{audio();rpOff();if(NETM[S.mode]){leaveNet();openOnline();return}
  if(S.camp){const i=S.camp.i,c=S.camp.c||0;if(lastWin){if(i<CAMPS[c].m.length-1)openBrief(c,i+1);else openCamp(c)}else startCamp(c,i);return}
  if(S.cmap){newGame(Object.assign(sameOpts(),{cmap:S.cmap}));begin();return}
  if(S.daily){startDaily();return}
  if(S.wk){startWeek(S.wk.i);return}
  newGame(sameOpts());begin()};
$('#bHome2').onclick=()=>{rpOff();leaveNet();newGame(curOpts());running=false;showStart()};
$('#bReplay').onclick=()=>{audio();rpEnter()};

// ================= share a replay as a link (kept on the shared server for 30 days) =================
let RPS=null,pendingRp=null;const SR_T='أرسل الإعادة لصاحبك';
const gzip=async(u8,de)=>new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(de?new DecompressionStream('gzip'):new CompressionStream('gzip'))).arrayBuffer());
const b64u=u8=>b64(u8).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),unb64u=s=>unb64(s.replace(/-/g,'+').replace(/_/g,'/'));
async function rpEnc(){const F=REC.f,n=F.length;let tot=0;for(const f of F)tot+=f.u.length/7;
  const step=Math.max(1,Math.ceil(n/360),Math.ceil(tot/45000)),ix=[];for(let i=0;i<n;i+=step)ix.push(i);if(ix[ix.length-1]!==n-1)ix.push(n-1);
  const meta=new TextEncoder().encode(JSON.stringify({v:1,w:MW,tl:REC.terr.length,sym:S.sym,th:S.theme,mode:S.mode,teams:S.teams,ally:S.ally.slice(0,4),col:S.col,emb:S.emb,tribe:S.tribe,sea:S.sea||0,me:ME,win:lastWin?1:0,dur:Math.round(S.t),nm:(prefs.name||'').slice(0,16),
    res:REC.res.map(r=>[r[0],r[1],r[2],r[3],r[4]>=1e9?-1:Math.round(r[4])]),heat:REC.d.slice(-9000)}));
  let sz=7+meta.length+REC.terr.length+2;for(const i of ix)sz+=8+F[i].u.length/7*10+F[i].b.length/6*7;
  const B=new Uint8Array(sz),V=new DataView(B.buffer);B[0]=82;B[1]=80;B[2]=1;V.setUint32(3,meta.length,true);B.set(meta,7);let o=7+meta.length;B.set(REC.terr,o);o+=REC.terr.length;V.setUint16(o,ix.length,true);o+=2;
  for(const i of ix){const f=F[i],u=f.u,b=f.b;V.setUint32(o,Math.round(f.t*10),true);V.setUint16(o+4,u.length/7,true);V.setUint16(o+6,b.length/6,true);o+=8;
    for(let j=0;j<u.length;j+=7){V.setUint16(o,u[j]&65535,true);B[o+2]=u[j+1];B[o+3]=u[j+2];V.setUint16(o+4,clamp(u[j+3],0,65535),true);V.setUint16(o+6,clamp(u[j+4],0,65535),true);V.setInt8(o+8,clamp(Math.round(u[j+5]/5),-127,127));B[o+9]=u[j+6];o+=10}
    for(let j=0;j<b.length;j+=6){V.setUint16(o,b[j]&65535,true);B[o+2]=b[j+1];B[o+3]=b[j+2];B[o+4]=b[j+3];B[o+5]=b[j+4];B[o+6]=clamp(b[j+5],0,100);o+=7}}
  return b64u(await gzip(B))}
async function rpDec(s){const B=await gzip(unb64u(s),1),V=new DataView(B.buffer,B.byteOffset,B.byteLength);if(B[0]!==82||B[1]!==80||B[2]!==1)throw new Error('bad');
  const ml=V.getUint32(3,true),m=JSON.parse(new TextDecoder().decode(B.subarray(7,7+ml)));let o=7+ml;if(!MAPS[mapKey(m.w)]||m.tl!==m.w*m.w||!Array.isArray(m.teams))throw new Error('bad');
  const tr=B.slice(o,o+m.tl);o+=m.tl;const n=V.getUint16(o,true),f=[];o+=2;
  for(let k=0;k<n;k++){const t=V.getUint32(o,true)/10,nu=V.getUint16(o+4,true),nb=V.getUint16(o+6,true);o+=8;const u=new Int32Array(nu*7),b=new Int32Array(nb*6);
    for(let j=0;j<nu*7;j+=7){u[j]=V.getUint16(o,true);u[j+1]=B[o+2];u[j+2]=B[o+3];u[j+3]=V.getUint16(o+4,true);u[j+4]=V.getUint16(o+6,true);u[j+5]=V.getInt8(o+8)*5;u[j+6]=B[o+9];if(u[j+1]>=UT.length)throw new Error('bad');o+=10}
    for(let j=0;j<nb*6;j+=6){b[j]=V.getUint16(o,true);b[j+1]=B[o+2];b[j+2]=B[o+3];b[j+3]=B[o+4];b[j+4]=B[o+5];b[j+5]=B[o+6];if(b[j+1]>=BT.length)throw new Error('bad');o+=7}
    f.push({t,u,b})}
  if(f.length<3)throw new Error('bad');return{m,terr:tr,f}}
const rpBase=()=>/github\.io$/.test(location.hostname)||location.hostname==='localhost'?location.origin+location.pathname:'https://ilo0ol.github.io/experiments/rimal/';
$('#bShareRp').onclick=async()=>{audio();const bt=$('#bShareRp');if(bt.disabled||!REC)return;bt.disabled=true;bt.textContent='نجهّز الرابط…';
  try{if(!REC.id){const d=await rpEnc();REC.id=(await api('/api/replays',{p:pid(),d})).id}}
  catch(e){bt.disabled=false;bt.textContent=e.message==='413'?'الإعادة كبيرة، ما قدرنا نرسلها':'ما قدرنا نرسلها. جرّب مرة ثانية';return}
  const url=rpBase()+'?rp='+REC.id;bt.disabled=false;bt.textContent=SR_T;
  try{if(navigator.share){await navigator.share({title:'حرب الرمال',text:'شوف إعادة معركتي بحرب الرمال:',url});return}}catch(e){if(e&&e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(url);bt.textContent='نسخت الرابط، أرسله لصاحبك ✓';setTimeout(()=>{if(bt.textContent.endsWith('✓'))bt.textContent=SR_T},3500)}catch(e){prompt('انسخ الرابط وأرسله لصاحبك:',url)}};
async function rpOpen(id){$('#shRp').hidden=false;$('#shRpT').textContent='نجيب إعادة المعركة اللي وصلتك…';$('#shRpGo').hidden=true;
  try{const r=await rpDec((await api('/api/replays/'+id)).d),m=r.m;pendingRp=r;
    $('#shRpT').textContent=`وصلتك إعادة معركة${m.nm?` ${m.nm}`:''}: ${MODES[m.mode]?MODES[m.mode].n:'معركة'}، طولها ${fmtTime(m.dur)}`;$('#shRpGo').hidden=false}
  catch(e){pendingRp=null;$('#shRpT').textContent=e.message==='404'?'ما لقينا الإعادة. الإعادات تنحذف بعد ٣٠ يوم.':'ما قدرنا نجيب الإعادة. تأكد من النت وافتح الرابط مرة ثانية.'}}
function rpShared(){const r=pendingRp;if(!r)return;const m=r.m,mode=m.teams.length>3?'ffa':m.teams.length>2?'two':'duel';$('#shRp').hidden=true;leaveNet();
  newGame({diff:'normal',mode,map:mapKey(m.w),theme:THEMES[m.th]?m.th:'desert',cmap:{w:m.w,t:b64(r.terr),sym:m.sym===4?4:2,th:THEMES[m.th]?m.th:'desert',res:[],seed:1},tribes:m.tribe});
  S.teams=m.teams.slice();if(Array.isArray(m.ally))for(let t=0;t<4;t++)S.ally[t]=m.ally[t];S.sea=m.sea?1:0;S.fl=null;S.storm=null;S.carv=null;
  S.col=pickCols(m.col);S.emb=Array.isArray(m.emb)?m.emb.map(x=>clamp(x|0,0,EMBS.length-1)):[0,0,0,0];applyCols(S.col,S.emb);makeIcons();S.over=true;running=false;
  REC={last:0,f:r.f,d:Array.isArray(m.heat)?m.heat:[],res:(m.res||[]).filter(a=>Array.isArray(a)&&['food','gold','meat'].includes(a[1])).map(a=>[a[0],a[1],a[2],a[3],a[4]<0?1e9:a[4]]),terr:r.terr};RPS=m;rpEnter();
  toast(`إعادة معركة${m.nm?` ${m.nm}`:''}. اضغط «خروج» إذا خلصت`,'good')}
$('#shRpGo').onclick=()=>{audio();rpShared()};
$('#bMenu').onclick=()=>{audio();pause()};
$('#oSpeed').onclick=()=>{prefs.speed=prefs.speed===1?1.5:prefs.speed===1.5?2:1;store.set(PREF,prefs);syncOpts()};
$('#oSound').onclick=()=>{prefs.sound=!prefs.sound;store.set(PREF,prefs);audio();syncOpts()};
$('#oVib').hidden=!navigator.vibrate;$('#oVib').onclick=()=>{prefs.vib=!prefs.vib;store.set(PREF,prefs);syncOpts();buzz(60)};
// campaign and achievements screens
let campC=0;
function openCamp(c){if(c!=null)campC=c;prefs.campSeen=2;store.set(PREF,prefs);const CK=CAMPS[campC],done=prefs[CK.k]||0;
  document.querySelectorAll('[data-cc]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.cc===campC));
  $('#cList').innerHTML=CK.m.map((c,i)=>`<button class="mi${i<done?' done':''}" data-i="${i}"${i>done?' disabled':''}><span class="n">${i<done?'✓':i+1}</span><span>${c.n}<small>${i<done?'خلصتها، تقدر تعيدها':i===done?'المهمة الجاية':'تنفتح بعد اللي قبلها'}</small></span></button>`).join('');
  $('#cTabs').hidden=false;$('#cList').hidden=false;$('#cBrief').hidden=true;$('#cDone').hidden=done<CK.m.length;show(ovCamp)}
function openBrief(c,i){campC=c;const CK=CAMPS[c],m=CK.m[i];$('#cbNum').textContent=`${CK.n}: المهمة ${i+1} من ${CK.m.length}`;$('#cbName').textContent=m.n;$('#cbStory').textContent=m.story;$('#cbGoal').innerHTML=`<b>المطلوب:</b> ${m.goal}`;
  $('#cbGo').dataset.i=i;$('#cTabs').hidden=true;$('#cList').hidden=true;$('#cDone').hidden=true;$('#cBrief').hidden=false;show(ovCamp)}
function startCamp(c,i){const C=CAMPS[c].m[i];rpOff();leaveNet();newGame({diff:C.diff,mode:C.mode,map:C.map,theme:C.theme,camp:i,cc:c,tribes:[prefs.tribe]});begin()}
$('#bCamp').onclick=()=>{audio();openCamp()};
document.querySelectorAll('[data-cc]').forEach(b=>b.onclick=()=>openCamp(+b.dataset.cc));
$('#cList').onclick=e=>{const b=e.target.closest('.mi');if(b&&!b.disabled)openBrief(campC,+b.dataset.i)};
$('#cbGo').onclick=()=>{audio();startCamp(campC,+$('#cbGo').dataset.i)};
$('#cBack').onclick=()=>{if(!$('#cBrief').hidden)openCamp();else showStart()};
function openAch(){const n=ACH.filter(a=>AS.u[a[0]]).length;$('#achN').textContent=`فتحت ${n} من ${ACH.length}`;
  $('#aList').innerHTML=ACH.map(([id,nm,d])=>{const on=!!AS.u[id];return `<div class="ai${on?'':' off'}">${MEDAL(on)}<div><b>${nm}</b><small>${d}${id==='raider'&&!on?` (${Math.min(10,AS.loot)}/10)`:''}</small></div></div>`}).join('');show(ovAch)}
$('#bAch').onclick=()=>{audio();openAch()};$('#aBack').onclick=()=>showStart();
// replay controls
el.rpPlay.onclick=()=>{if(!RP)return;if(!RP.play&&RP.i>=REC.f.length-1)RP.i=0;RP.play=!RP.play;rpSync()};
el.rpSpd.onclick=()=>{if(!RP)return;RP.spd=RP.spd>=16?2:RP.spd*2;rpSync()};
el.rpSeek.addEventListener('input',()=>{if(!RP)return;RP.i=el.rpSeek.value/1000*(REC.f.length-1);rpBuild();rpSync()});
function rpExit(){rpOff();if(RPS){RPS=null;pendingRp=null;try{const q=new URLSearchParams(location.search);q.delete('rp');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:''))}catch(e){}newGame(curOpts());showStart();return}show(ovEnd)}
$('#rpExit').onclick=rpExit;
el.obj.onclick=()=>{if(running&&!paused)objGo()};
$('#help2').insertAdjacentHTML('beforeend',$('#help .rules').outerHTML);
document.addEventListener('visibilitychange',()=>{if(document.hidden){saveGame();if(running&&!paused&&ROLE==='solo')pause()}});
addEventListener('pagehide',saveGame);
addEventListener('resize',resize);

// ================= daily challenge =================
const SERVER=(()=>{try{const u=new URLSearchParams(location.search).get('server');if(u&&/^https?:\/\//.test(u))return u.replace(/\/$/,'')}catch(e){}return 'https://experiments-production-0455.up.railway.app'})();
const dayKey=()=>new Date(Date.now()+3*3600e3).toISOString().slice(0,10);
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function dailyOpts(day){day=day||dayKey();const R=mulberry(hashStr('rimal-'+day)),th=Object.keys(THEMES)[(R()*4)|0],a=TK[(R()*4)|0],b=TK[(R()*4)|0];return{diff:'hard',mode:'duel',map:'m',theme:th,seed:(R()*2147483646)|0,daily:day,tribes:[a,b]}}
function pid(){if(!prefs.pid){prefs.pid=Math.random().toString(36).slice(2,12)+Date.now().toString(36).slice(-4);store.set(PREF,prefs)}return prefs.pid}
const board=day=>'rimal-'+day;
async function api(path,body){const r=await fetch(SERVER+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});if(!r.ok)throw new Error(r.status);return r.json()}
function boardHtml(d){if(!d||!d.top||!d.top.length)return '<li class="muted">ما فيه أحد بالجدول للحين. كن أول واحد!</li>';
  let h=d.top.map(x=>`<li class="${x.me?'me':''}">${esc(x.name)}<b>${fmtTime(x.v)}</b></li>`).join('');if(d.me&&!d.top.some(x=>x.me))h+=`<li class="me muted">أنت بالمركز ${d.me.rank}<b>${fmtTime(d.me.v)}</b></li>`;return h}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function dailyUI(){const o=dailyOpts(),best=prefs.daily[o.daily];$('#dDesc').textContent=`خريطة ${THEMES[o.theme].n}، وقبيلتك ${TRIBES[o.tribes[0]].n}، على الصعوبة الصعبة${best?` · أفضل وقت لك: ${fmtTime(best)}`:''}`}
async function loadBoard(elm,day){try{const d=await api(`/api/scores/${board(day)}?p=${encodeURIComponent(pid())}`);elm.innerHTML=boardHtml(d)}catch(e){elm.innerHTML='<li class="muted">ما قدرنا نوصل لجدول النتائج. تقدر تلعب، ووقتك ينحفظ عندك.</li>'}}
function openDaily(){const o=dailyOpts(),best=prefs.daily[o.daily];$('#dyLead').textContent='خريطة وحدة لكل اللاعبين اليوم، على الصعوبة الصعبة. افز بأسرع وقت تقدر عليه.';
  $('#dyInfo').innerHTML=`<div><small>الخريطة</small><b>${THEMES[o.theme].n}</b></div><div><small>قبيلتك</small><b>${TRIBES[o.tribes[0]].n}</b></div><div><small>أفضل وقت لك</small><b>${best?fmtTime(best):'—'}</b></div>`;
  $('#dyName').value=prefs.name||'';show($('#ovDaily'));loadBoard($('#dyBoard'),o.daily)}
function startDaily(){rpOff();leaveNet();newGame(dailyOpts());begin()}
function dailyEnd(win){const day=S.daily,ed=$('#eDaily');ed.hidden=true;if(!win)return;const t=Math.round(S.t),best=prefs.daily[day];
  if(!best||t<best){prefs.daily[day]=t;const ks=Object.keys(prefs.daily).sort();while(ks.length>30)delete prefs.daily[ks.shift()];store.set(PREF,prefs)}
  ed.hidden=false;ed.innerHTML=`${!best||t<best?'أفضل وقت لك اليوم':'وقتك'}: ${fmtTime(t)}${prefs.name?'':'. اكتب اسمك بشاشة التحدي عشان يطلع بالجدول.'}<ol class="board" id="eBoard"><li class="muted">نرسل وقتك…</li></ol>`;
  const eb=$('#eBoard');if(!prefs.name){loadBoard(eb,day);return}
  api(`/api/scores/${board(day)}`,{p:pid(),name:prefs.name,v:t}).then(d=>{eb.innerHTML=boardHtml(d)}).catch(()=>{eb.innerHTML='<li class="muted">ما قدرنا نرسل وقتك للجدول، بس انحفظ عندك.</li>'})}
$('#bDaily').onclick=()=>{audio();openDaily()};
$('#bSurv').onclick=()=>{audio();startSurv()};
$('#dyGo').onclick=()=>{audio();const n=$('#dyName').value.trim().slice(0,16);if(n!==prefs.name){prefs.name=n;store.set(PREF,prefs)}startDaily()};
$('#dyBack').onclick=()=>showStart();

// ================= weekly tournament: three stages, the same for everyone this week =================
const WKS=[{n:'المرحلة الأولى',d:'واحد ضد واحد على خريطة صغيرة',mode:'duel',map:'s',diff:'normal'},{n:'المرحلة الثانية',d:'أنت ضد اثنين',mode:'two',map:'m',diff:'normal'},{n:'المرحلة الثالثة',d:'واحد ضد واحد على الصعوبة الصعبة',mode:'duel',map:'m',diff:'hard'}];
const wkDay=()=>Math.floor((Date.now()+3*3600e3)/864e5),wkNo=()=>Math.floor((wkDay()+4)/7),wkLeft=()=>7-((wkDay()+4)%7);
const daysAr=n=>n===1?'يوم':n===2?'يومين':`${arN(n)} أيام`;
function wkOpts(i,k){k=k||wkNo();const w=WKS[i],R=mulberry(hashStr(`rimal-wk-${k}-${i}`)),ths=Object.keys(THEMES),th=ths[(R()*ths.length)|0],tr=[0,1,2,3].map(()=>TK[(R()*TK.length)|0]);
  return{diff:w.diff,mode:w.mode,map:w.map,theme:th,seed:(R()*2147483646)|0,wk:{k,i},tribes:tr}}
function wkMe(){const k=wkNo();if(!prefs.wk||prefs.wk.k!==k)prefs.wk={k,b:[0,0,0]};return prefs.wk}
const wkTot=P=>P.b.every(x=>x)?P.b.reduce((a,b)=>a+b,0):0;
function wkUI(){const P=wkMe(),n=P.b.filter(x=>x).length,t=wkTot(P);$('#wDesc').textContent=`${t?`مجموعك ${fmtTime(t)}`:`خلصت ${arN(n)} من ٣ مراحل`} · تخلص بعد ${daysAr(wkLeft())}`}
function openWeek(){const P=wkMe(),k=P.k;
  $('#wkLead').textContent=`ثلاث مراحل نفسها لكل اللاعبين هالأسبوع. افز فيها كلها، ومجموع أوقاتك يدخل الجدول. البطولة تخلص بعد ${daysAr(wkLeft())}.`;
  $('#wkStages').innerHTML=WKS.map((w,i)=>{const o=wkOpts(i,k);return`<button data-wk="${i}"><span class="n">${arN(i+1)}</span><span class="tx"><b>${w.n}</b><small>${w.d} · ${THEMES[o.theme].n} · قبيلتك ${TRIBES[o.tribes[0]].n}</small></span><span class="tm">${P.b[i]?fmtTime(P.b[i]):'العب'}</span></button>`}).join('');
  const t=wkTot(P);$('#wkTot').textContent=t?`مجموع وقتك: ${fmtTime(t)}`:`خلصت ${arN(P.b.filter(x=>x).length)} من ٣ مراحل`;
  $('#wkName').value=prefs.name||'';show($('#ovWeek'));const bd=$('#wkBoard');bd.innerHTML='<li class="muted">نجيب الجدول…</li>';
  if(t&&prefs.name)api(`/api/scores/${board('wk-'+k)}`,{p:pid(),name:prefs.name,v:t}).then(d=>{bd.innerHTML=boardHtml(d)}).catch(()=>loadBoard(bd,'wk-'+k));else loadBoard(bd,'wk-'+k)}
function startWeek(i){rpOff();leaveNet();newGame(wkOpts(i));begin()}
function wkEnd(win){const ed=$('#eDaily'),w=S.wk;ed.hidden=true;if(!win)return;const P=wkMe();ed.hidden=false;
  if(P.k!==w.k){ed.textContent='خلص الأسبوع اللي بدأت فيه هالمرحلة، فما انحسب وقتك. جرّب مراحل الأسبوع الجديد.';return}
  const t=Math.round(S.t),old=P.b[w.i],better=!old||t<old;if(better){P.b[w.i]=t;store.set(PREF,prefs)}
  const left=P.b.filter(x=>!x).length,tot=wkTot(P);
  if(left){ed.textContent=`${better?'أفضل وقت لك بهالمرحلة':'وقتك'}: ${fmtTime(t)}. باقي لك ${left===1?'مرحلة وحدة':'مرحلتين'} عشان يدخل مجموعك جدول الأسبوع.`;return}
  ed.innerHTML=`${esc(better?'مجموع وقتك بالمراحل الثلاث':'مجموعك ما تغيّر')}: ${fmtTime(tot)}${prefs.name?'':'. اكتب اسمك بشاشة البطولة عشان يطلع بالجدول.'}<ol class="board" id="eBoard"><li class="muted">نرسل مجموعك…</li></ol>`;
  const eb=$('#eBoard');if(!prefs.name){loadBoard(eb,'wk-'+w.k);return}
  api(`/api/scores/${board('wk-'+w.k)}`,{p:pid(),name:prefs.name,v:tot}).then(d=>{eb.innerHTML=boardHtml(d)}).catch(()=>{eb.innerHTML='<li class="muted">ما قدرنا نرسل مجموعك للجدول، بس انحفظ عندك.</li>'})}
const wkName=()=>{const n=$('#wkName').value.trim().slice(0,16);if(n!==prefs.name){prefs.name=n;store.set(PREF,prefs)}};
$('#bWeek').onclick=()=>{audio();openWeek()};
$('#wkStages').onclick=e=>{const b=e.target.closest('[data-wk]');if(!b)return;audio();wkName();startWeek(+b.dataset.wk)};
$('#wkName').onchange=()=>{wkName();const P=wkMe(),t=wkTot(P),bd=$('#wkBoard');if(t&&prefs.name)api(`/api/scores/${board('wk-'+P.k)}`,{p:pid(),name:prefs.name,v:t}).then(d=>{bd.innerHTML=boardHtml(d)}).catch(()=>{})};
$('#wkBack').onclick=()=>{wkName();showStart()};

// ================= map editor =================
const ovEd=$('#ovEd'),edBar=$('#edBar');let edOpt={s:'m',y:2,t:'desert'},edLastPrep=0,edLastGold=null,pendingMap=null;
const mapKey=w=>w<=52?'s':w<=64?'m':'l';
function useCmap(cm){alloc(cm.w);const t=unb64(cm.t);if(t.length!==MW*MH)return null;terr.set(t);rebuildBlk();return{seed:cm.seed||1,res:cm.res.map(([k,x,y])=>({t:k?'gold':'food',x,y,amt:k?1800:170}))}}
function cmapNow(){const res=[];for(const e of S.ents.values())if(e.k==='r')res.push([e.type==='gold'?1:0,e.tx,e.ty]);return{w:MW,sym:S.sym,th:S.theme,t:b64(terr),res,seed:S.seed||1}}
function encMap(cm){const t=unb64(cm.t).map(v=>v>3?0:v),o=[1,cm.w,cm.sym,Object.keys(THEMES).indexOf(cm.th)];let i=0;while(i<t.length){const v=t[i];let n=1;while(i+n<t.length&&t[i+n]===v&&n<64)n++;o.push(v|((n-1)<<2));i+=n}
  o.push(255);for(const[k,x,y]of cm.res)o.push(k,x,y);return b64(new Uint8Array(o)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function decMap(s){try{const u=unb64(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4));if(u[0]!==1||![52,64,88].includes(u[1])||![2,4].includes(u[2]))return null;const w=u[1],N=w*w,t=new Uint8Array(N);let i=4,j=0;
  while(i<u.length&&u[i]!==255&&j<N){const v=u[i]&3,n=(u[i]>>2)+1;t.fill(v,j,Math.min(N,j+n));j+=n;i++}if(j!==N||u[i]!==255)return null;i++;const res=[];for(;i+2<u.length;i+=3)if(u[i]<2&&u[i+1]<w&&u[i+2]<w)res.push([u[i],u[i+1],u[i+2]]);
  return{w,sym:u[2],th:Object.keys(THEMES)[u[3]]||'desert',t:b64(t),res,seed:1}}catch(e){return null}}
function edSync(){document.querySelectorAll('[data-es]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.es===edOpt.s));document.querySelectorAll('[data-ey]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.ey===edOpt.y));
  document.querySelectorAll('[data-et]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.et===edOpt.t));$('#edLast').hidden=!store.get('rimal-map')}
function openEd(){edSync();show(ovEd)}
function edStart(cm,blank){rpOff();leaveNet();REC=null;running=false;paused=false;const sym=cm?cm.sym:edOpt.y,th=cm?cm.th:edOpt.t;let g;
  if(cm)g=useCmap(cm);else{alloc(MAPS[edOpt.s].w);if(blank){terr.fill(0);rebuildBlk();g={seed:1,res:[]}}else{g=null;while(!g)g=genMap((Math.random()*2147483647)|0,sym,th);for(let i=0;i<terr.length;i++)if(terr[i]===4)terr[i]=0}}
  if(!g){toast('الخريطة خربانة','bad');return}
  const M=MODES[sym===4?'ffa':'duel'];S={v:2,seed:g.seed,diff:'normal',mode:'edit',map:mapKey(MW),sym,theme:th,camp:null,teams:M.teams.slice(),ally:mkAlly(M),dead:[],t:0,nextId:1,res:[],stats:[],up:[],ents:new Map(),proj:[],explored:new Uint8Array(MW*MH).fill(1),ai:{},over:false,storm:null,carv:null,tut:null,tribe:['','','',''],edit:1};
  for(let t=0;t<4;t++){S.res[t]={food:0,gold:0};S.stats[t]=mkStats();S.up[t]={melee:0,ranged:0,armor:0,gather:0}}
  ED={tool:'water',big:1};rebuildBlk();for(const r of g.res)mkRes(r.t,r.x,r.y,r.amt);for(const t of S.teams){const p=baseOf(t);mkBld('keep',t,p[0],p[1],true)}edFix();
  HUM=[0];aiTeams=[];ROLE='solo';ME=0;afterLoad();fexp.fill(1);computeVis();cam.z=ZMIN();centerOn(WW/2,WH/2);
  $('#game').classList.add('ed');edBar.hidden=false;edTools();show(null);el.toasts.innerHTML='';toast('ارسم بإصبعك أو بالماوس. وبإصبعين تكبّر وتصغّر، وأداة «تحريك» تحرّك الخريطة.');edSave()}
function edBases(){return S.teams.map(t=>{const p=baseOf(t);return[p[0]+1.5,p[1]+1.5]})}
function edFix(){rebuildBlk();for(const e of S.ents.values())if(e.k!=='u')markRect(e,2)}
function edResAt(x,y){for(const e of S.ents.values())if(e.k==='r'&&x>=e.tx&&x<e.tx+e.w&&y>=e.ty&&y<e.ty+e.h)return e;return null}
function edPaintTile(x,y){const tool=ED.tool,bs=edBases(),rots=S.sym===4?[0,1,2,3]:[0,2];let ch=false;
  const prot=(px,py,w)=>bs.some(c=>Math.hypot(px+w/2-c[0],py+w/2-c[1])<5.5);
  for(const r of rots){
    if(tool==='palm'||tool==='gold'){const w=tool==='gold'?2:1,p=rotP(x,y,w,r);let ok=true;for(let j=0;j<w&&ok;j++)for(let i=0;i<w;i++){const xx=p[0]+i,yy=p[1]+j;if(!inMap(xx,yy)||terr[idx(xx,yy)]===1||terr[idx(xx,yy)]===2||edResAt(xx,yy)||blk[idx(xx,yy)]){ok=false;break}}
      if(ok&&!prot(p[0],p[1],w)){mkRes(tool==='gold'?'gold':'food',p[0],p[1],tool==='gold'?1800:170);ch=true}continue}
    const p=rotP(x,y,1,r);if(!inMap(p[0],p[1]))continue;const v=tool==='water'?1:tool==='rock'?2:tool==='grass'?3:0;
    if(v!==0&&v!==3&&prot(p[0],p[1],1))continue;const re=edResAt(p[0],p[1]);if(re&&(v===1||v===2||tool==='sand')){S.ents.delete(re.id);ch=true}
    if(terr[idx(p[0],p[1])]!==v&&!(v!==0&&[...S.ents.values()].some(e=>e.k==='b'&&p[0]>=e.tx&&p[0]<e.tx+e.w&&p[1]>=e.ty&&p[1]<e.ty+e.h))){terr[idx(p[0],p[1])]=v;ch=true}}
  return ch}
function edPaint(sx,sy){const[wx,wy]=toWorld(sx,sy),x=tl(wx),y=tl(wy);if(!inMap(x,y))return;let ch=false;
  if(ED.tool==='gold'){if(edLastGold&&Math.hypot(x-edLastGold[0],y-edLastGold[1])<3)return;edLastGold=[x,y];ch=edPaintTile(x,y)}
  else if(ED.tool==='palm')ch=edPaintTile(x,y);
  else{const R=ED.big?1:0;for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++)if(i*i+j*j<=R*R+1&&edPaintTile(x+i,y+j))ch=true}
  if(ch){edFix();ED.dirty=1}}
function edTick(now){if(ED&&ED.dirty&&now-edLastPrep>(ED.down?260:60)){edLastPrep=now;ED.dirty=0;prepTerrain(ED.down);prepMini();if(!ED.down)edSave()}}
function edTools(){edBar.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===ED.tool));$('#edBrush').textContent=ED.big?'فرشاة كبيرة':'فرشاة صغيرة'}
function edSave(){if(S&&S.edit)store.set('rimal-map',cmapNow())}
function edCheck(){const B=base0(),s0=[B.x+1,B.y+3],rots=S.sym===4?[1,2,3]:[2];return rots.every(r=>{const p=rotP(s0[0],s0[1],1,r);return reach(s0[0],s0[1],p[0],p[1])})}
function edExit(){ED=null;$('#game').classList.remove('ed');edBar.hidden=true}
edBar.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{ED.tool=b.dataset.tool;edLastGold=null;edTools()});
$('#edBrush').onclick=()=>{ED.big=ED.big?0:1;edTools()};
$('#edPlay').onclick=()=>{audio();edFix();if(!edCheck()){toast('القواعد ما توصل لبعض. افتح طريق بالممحاة','bad');return}const cm=cmapNow();edSave();edExit();
  const mode=cm.sym===4?(['team','ffa','two'].includes(prefs.mode)?prefs.mode:'team'):'duel';newGame({diff:prefs.diff,mode,map:mapKey(cm.w),theme:cm.th,cmap:cm,tribes:[prefs.tribe]});begin()};
$('#edShare').onclick=async()=>{audio();const cm=cmapNow();edSave();const base=/github\.io$/.test(location.hostname)||location.hostname==='localhost'?location.origin+location.pathname:'https://ilo0ol.github.io/experiments/rimal/',url=base+'#map='+encMap(cm);
  try{if(navigator.share){await navigator.share({title:'حرب الرمال',text:'سويت خريطة بحرب الرمال، جرّبها:',url});return}}catch(e){if(e&&e.name==='AbortError')return}
  try{await navigator.clipboard.writeText(url);toast('نسخت رابط الخريطة، أرسله لصاحبك','good')}catch(e){prompt('انسخ الرابط وأرسله لصاحبك:',url)}};
$('#edExit').onclick=()=>{edSave();edExit();newGame(curOpts());showStart()};
$('#bEd').onclick=()=>{audio();openEd()};
document.querySelectorAll('[data-es]').forEach(b=>b.onclick=()=>{edOpt.s=b.dataset.es;edSync()});
document.querySelectorAll('[data-ey]').forEach(b=>b.onclick=()=>{edOpt.y=+b.dataset.ey;edSync()});
document.querySelectorAll('[data-et]').forEach(b=>b.onclick=()=>{edOpt.t=b.dataset.et;edSync()});
$('#edNew').onclick=()=>{audio();edStart(null,true)};$('#edRand').onclick=()=>{audio();edStart(null,false)};
$('#edLast').onclick=()=>{audio();const cm=store.get('rimal-map');if(cm&&cm.t)edStart(cm)};$('#edBack').onclick=()=>showStart();
// ================= map gallery (shared server) =================
let galSort='top',pubMap=null,galMaps=[];
function mapThumb(cm){const c=document.createElement('canvas');c.width=c.height=cm.w;const g=c.getContext('2d'),im=g.createImageData(cm.w,cm.w),t=unb64(cm.t),C={0:[217,183,124],1:[60,151,184],2:[130,108,80],3:[150,166,86],4:[184,146,100]};
  for(let i=0;i<t.length;i++){const q=C[t[i]]||C[0];im.data[i*4]=q[0];im.data[i*4+1]=q[1];im.data[i*4+2]=q[2];im.data[i*4+3]=255}g.putImageData(im,0,0);
  for(const[k,x,y]of cm.res){g.fillStyle=k?'#f4c542':'#2f6b28';g.fillRect(x,y,k?2:1,k?2:1)}return c}
function galStat(s){$('#gStat').textContent=s||'';$('#gStat').hidden=!s}
function openGal(pub){pubMap=pub||null;$('#gPub').hidden=!pubMap;if(pubMap){$('#gName').value='';$('#gBy').value=prefs.name||'';const th=$('#gThumb');th.replaceChildren(mapThumb(pubMap))}galStat('');show($('#ovGal'));galLoad()}
async function galLoad(){document.querySelectorAll('[data-gs]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.gs===galSort));const L=$('#gList');L.innerHTML='<li class="muted">نجيب الخرايط…</li>';
  try{const d=await api(`/api/maps?sort=${galSort}&p=${encodeURIComponent(pid())}`);galMaps=d.maps||[];galRender()}catch(e){L.innerHTML='<li class="muted">ما قدرنا نوصل للمعرض الحين. تأكد من النت وجرّب بعدين.</li>'}}
function galRender(){const L=$('#gList');if(!galMaps.length){L.innerHTML='<li class="muted">المعرض فاضي للحين. ارسم خريطة بالمحرر وانشرها، وتكون أول وحدة!</li>';return}L.replaceChildren();
  for(const m of galMaps){const cm=decMap(m.d);if(!cm)continue;const li=document.createElement('li'),th=mapThumb(cm),info=document.createElement('div'),nm=document.createElement('b'),by=document.createElement('small'),meta=document.createElement('small'),acts=document.createElement('div');
    th.className='th';nm.textContent=m.name;by.textContent=m.by?`رسمها: ${m.by}`:'رسّام مجهول';meta.textContent=`${cm.sym===4?'٤ قبائل':'قبيلتين'} · ${MAPS[mapKey(cm.w)].n} · لعبوها ${arN(m.plays)} مرة`;info.className='gi';info.append(nm,by,meta);
    const play=document.createElement('button');play.className='btn sm';play.textContent='العبها';play.onclick=()=>galPlay(m,cm);
    const like=document.createElement('button');like.className='like';like.setAttribute('aria-pressed',m.liked);like.setAttribute('aria-label',m.liked?'شيل الإعجاب':'عجبتني');like.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 17s-6.5-4-6.5-8.4A3.6 3.6 0 0 1 10 6a3.6 3.6 0 0 1 6.5 2.6C16.5 13 10 17 10 17z"/></svg>';const lc=document.createElement('span');lc.textContent=arN(m.likes);like.append(lc);like.onclick=()=>galLike(m,like,lc);
    acts.className='ga';acts.append(play,like);if(m.mine){const del=document.createElement('button');del.className='link';del.textContent='احذفها';del.onclick=()=>galDel(m);acts.append(del)}
    li.append(th,info,acts);L.append(li)}}
async function galLike(m,btn,lc){audio();try{const r=await api(`/api/maps/${m.id}/like`,{p:pid()});m.likes=r.likes;m.liked=r.liked;btn.setAttribute('aria-pressed',r.liked);btn.setAttribute('aria-label',r.liked?'شيل الإعجاب':'عجبتني');lc.textContent=arN(r.likes);sfx('sel')}catch(e){galStat('ما قدرنا نسجّل إعجابك، جرّب بعدين')}}
async function galDel(m){if(!confirm(`تحذف «${m.name}» من المعرض؟`))return;try{await api(`/api/maps/${m.id}/delete`,{p:pid()});galMaps=galMaps.filter(x=>x!==m);galRender();galStat('انحذفت الخريطة من المعرض')}catch(e){galStat('ما قدرنا نحذفها، جرّب بعدين')}}
function galPlay(m,cm){audio();api(`/api/maps/${m.id}/play`,{}).catch(()=>{});if(ED)edExit();leaveNet();newGame({diff:prefs.diff,mode:cm.sym===4?(['team','ffa','two'].includes(prefs.mode)?prefs.mode:'team'):'duel',map:mapKey(cm.w),theme:cm.th,cmap:cm,tribes:[prefs.tribe]});begin();toast(`تلعب «${m.name}»${m.by?` من ${m.by}`:''}`,'good')}
async function galPublish(){const name=$('#gName').value.trim().slice(0,30),by=$('#gBy').value.trim().slice(0,16);if(!name){galStat('اكتب اسم للخريطة');$('#gName').focus();return}if(!pubMap)return;
  if(by!==(prefs.name||'')){prefs.name=by;store.set(PREF,prefs)}const b=$('#gGo');b.disabled=true;galStat('ننشر خريطتك…');
  try{const r=await api('/api/maps',{p:pid(),name,by,d:encMap(pubMap)});pubMap=null;$('#gPub').hidden=true;galSort='new';galStat(r.dup?'هذي الخريطة موجودة بالمعرض من قبل':'انتشرت خريطتك بالمعرض! الحين يقدر أي أحد يلعبها');galLoad()}
  catch(e){galStat(String(e.message)==='429'?'نشرت خرايط كثير الحين، جرّب بعد ساعة':'ما قدرنا ننشرها الحين، تأكد من النت وجرّب بعدين')}b.disabled=false}
function galClose(){if(ED){show(null)}else showStart()}
document.querySelectorAll('[data-gs]').forEach(b=>b.onclick=()=>{galSort=b.dataset.gs;galLoad()});
$('#gGo').onclick=()=>{audio();galPublish()};$('#gBack').onclick=()=>galClose();
$('#bGal').onclick=()=>{audio();openGal(null)};$('#edGal').onclick=()=>{audio();openGal(null)};
$('#edPub').onclick=()=>{audio();edFix();if(!edCheck()){toast('القواعد ما توصل لبعض. افتح طريق بالممحاة قبل لا تنشرها','bad');return}const cm=cmapNow();edSave();openGal(cm)};
function checkShared(){try{const rq=new URLSearchParams(location.search).get('rp');if(rq&&/^[A-Za-z0-9]{8}$/.test(rq))rpOpen(rq)}catch(e){}const m=/#map=([A-Za-z0-9_-]+)/.exec(location.hash);if(!m)return;pendingMap=decMap(m[1]);try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}$('#shMap').hidden=!pendingMap}
$('#shPlay').onclick=()=>{if(!pendingMap)return;audio();const cm=pendingMap;$('#shMap').hidden=true;leaveNet();newGame({diff:prefs.diff,mode:cm.sym===4?'team':'duel',map:mapKey(cm.w),theme:cm.th,cmap:cm,tribes:[prefs.tribe]});begin()};
$('#shEdit').onclick=()=>{if(!pendingMap)return;audio();$('#shMap').hidden=true;edStart(pendingMap)};

// ================= install as an app =================
let instEv=null;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function instUI(){$('#bInstall').hidden=standalone()||!(instEv||isIOS)}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEv=e;instUI()});
addEventListener('appinstalled',()=>{instEv=null;instUI()});
$('#bInstall').onclick=async()=>{if(instEv){instEv.prompt();await instEv.userChoice.catch(()=>{});instEv=null;instUI()}else $('#iosTip').hidden=!$('#iosTip').hidden};
if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost')&&!window.claude?.hot)navigator.serviceWorker.register('sw.js').catch(()=>{});

// ================= loop =================
let last=performance.now(),miniT=0,uiT=0;
function frame(now){
  const rdt=Math.min(.1,(now-last)/1000);last=now;
  if(S&&running&&!S.over){
    if(ROLE==='guest')guestTick(rdt);
    else if(!paused&&!netWait){let t=rdt*(ROLE==='solo'?prefs.speed:1);while(t>1e-4){const d=Math.min(t,.05);step(d);t-=d;if(!running)break}if(ROLE==='solo'){saveT-=rdt;if(saveT<=0){saveT=20;saveGame()}}}
    if(ROLE==='host'&&running){snapT-=rdt;if(snapT<=0){snapT=NET4(S.mode)?.3:.2;hostSnaps()}}
    if(ROLE!=='solo')netWatch();
    if(REC&&S.t-REC.last>=1)recFrame()}
  if(RP)rpTick(rdt);if(ED)edTick(now);
  if(S){keyPan(rdt);updFx(rdt);render(now/1000);miniT-=rdt;if(miniT<=0){miniT=.25;drawMini()}uiT-=rdt;if(uiT<=0){uiT=.2;uiTick()}}
  requestAnimationFrame(frame);
}
function boot(data){
  applyCols(pickCols([prefs.col|0]),[myEmb()]);resize();makeIcons();
  const st=data&&data.state;
  if(st&&load(st)){running=true;paused=true;syncOpts();show(ovPause)}
  else{newGame(curOpts());checkShared();showStart()}
  uiTick();requestAnimationFrame(t=>{last=t;frame(t)});
}
window.claude?.hot?.snapshot?.(()=>({state:S&&running&&!S.over&&ROLE==='solo'?serialize():null}));
window.__rimal={get S(){return S},get cam(){return cam},get ME(){return ME},get ROLE(){return ROLE},get GRP(){return GRP},center:(x,y)=>centerOn(x,y),
  setAI(a){aiTeams=a;for(const t of a)if(!S.ai[t])S.ai[t]=aiNew(t)},sim(sec){let t=sec;while(t>0&&!S.over){step(.05);t-=.05}return{t:Math.round(S.t),over:S.over,ents:S.ents.size}},
  start(o){leaveNet();newGame(Object.assign(curOpts(),o||{}));begin()},spawn:(t,tm,x,y)=>mkUnit(t,tm,x,y),render:()=>render(performance.now()/1000),act:c=>act(c),
  art(g,t,team,T){BDRAW[t](g,0,0,TEAM[team||0],T||.3)},camp:(i,c)=>startCamp(c||0,i),daily:()=>startDaily(),terrImg(w){const c=document.createElement('canvas');c.width=c.height=w;c.getContext('2d').drawImage(terrC,0,0,w,w);return c.toDataURL()},reveal(){S.explored.fill(1);fexp.fill(1);visT=0},rec:()=>recFrame(),rp:()=>rpEnter(),get REC(){return REC},get RP(){return RP},get AS(){return AS},end:w=>{S.over=true;S.win=w?S.ally[ME]:-1;endGame(!!w)},storm(){S.storm={at:S.t+.1,until:S.t+28,w:1}},caravan:()=>spawnCaravan(),mk:(t,tm,tx,ty)=>mkBld(t,tm,tx,ty,true),ps:b=>portSea(b),pok:(x,y)=>portOk(x,y),get wsize(){return wsize},get prefs(){return prefs}};
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??{});
}
