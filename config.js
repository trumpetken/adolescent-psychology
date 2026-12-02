// 貼上自己的 Firebase 網頁應用程式設定；未設定時學生端可離線試用。
export const firebaseConfig = {
  apiKey: "AIzaSyBWEbZbqqV2yjCu_N2ZM-LmYPTLmsICSck",
  authDomain: "adolescent-psychology-7fb74.firebaseapp.com",
  databaseURL: "https://adolescent-psychology-7fb74-default-rtdb.firebaseio.com/",
  projectId: "adolescent-psychology-7fb74",
  storageBucket: "adolescent-psychology-7fb74.firebasestorage.app",
  messagingSenderId: "271433907666",
  appId: "1:271433907666:web:101f7772e24f9dc6eb5c0b",
  measurementId: "G-8JHMT09Q59"
};
// 每一批教學活動使用不同 ID，避免不同學年度的紀錄混在一起。
export const activityId = 'adolescent-psych-v1';
export const DEMO_CLASSES = {701:[1,2,3,4,5],702:[1,2,3,4,5]};
// 座標以 classroom.png 1520 × 1035 為基準，程式會跟隨底圖等比例縮放。
// box: [左,上,寬,高]；hot: 人物可點擊區；badge: 提示標記；dialogs: [左,上,寬,文字,尾巴方向]
export const W=1520,H=1035;
export const scenes = [
 {id:'01',hot:[205,190,165,220],badge:[350,232],box:[42,405,420,207],dialogs:[[120,105,220,'怎麼辦我長了一顆痘痘，好醜！','right']]},
 {id:'02',hot:[485,477,170,148],badge:[660,493],box:[370,171,365,205],dialogs:[[380,378,295,'被朋友誤會好委屈、學校功課多、每天睡不好，好想跟家人說，但我這樣會不會被說還像小孩。','right']]},
 {id:'03',hot:[0,666,464,369],badge:[433,754],box:[459,716,355,295],dialogs:[[36,618,152,'你怎麼今天下課都不跟大家去打球？','left'],[247,626,184,'心情很煩，不想打球也不想說話，不關你的事，走開啦！','right']]},
 {id:'04',hot:[792,84,309,267],badge:[1081,111],box:[770,348,421,183],dialogs:[[760,80,220,'你的髮型怎麼突然換了？','left'],[800,5,260,'我推上節目說他最愛這樣的女孩啊！','right']]},
 {id:'05',hot:[1195,272,167,231],badge:[1356,294],box:[1110,72,370,205],dialogs:[[1350,350,160,'看同學們最近都穿白鞋，我也要去買一雙。','side-left']]},
 {id:'06',hot:[893,518,181,288],badge:[1067,557],box:[930,809,510,203],dialogs:[[730,550,188,'上節課搬教具時，每個班級坐在窗邊的同學都在看我……','side-right']]}
];
export const cardIds=scenes.map(s=>s.id);
export const scenePath=id=>`assets/scenes/scene${id}.gif`;
export const cardPath=id=>`assets/cards/psych${id}.png`;
