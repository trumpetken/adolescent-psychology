import {firebaseConfig,activityId,DEMO_CLASSES} from './config.js';
export const configured=!!(firebaseConfig.apiKey&&firebaseConfig.databaseURL&&firebaseConfig.projectId&&firebaseConfig.appId);
export const rootPath=`activities/${activityId}`;
export async function roster(){
 try {const r=await fetch('./students.csv',{cache:'no-cache'}); if(!r.ok)throw Error('CSV'); const t=(await r.text()).replace(/^\uFEFF/,''); const lines=t.trim().split(/\r?\n/); const heads=lines.shift().split(',').map(x=>x.trim().replace(/^"|"$/g,''));const c=heads.findIndex(x=>['class','班級'].includes(x)),s=heads.findIndex(x=>['seat','座號'].includes(x));if(c<0||s<0)throw Error('header'); const out={};for(const l of lines){const a=l.split(',').map(x=>x.trim().replace(/^"|"$/g,''));const cl=a[c], n=Number(a[s]);if(!/^\d{1,6}$/.test(cl)||!Number.isInteger(n)||n<1||n>99)continue;(out[cl]??=[]).push(n);}for(const k of Object.keys(out))out[k]=[...new Set(out[k])].sort((a,b)=>a-b);if(!Object.keys(out).length)throw Error('empty'); return {data:out,demo:false};}catch(e){return {data:DEMO_CLASSES,demo:true};}
}
let sdk;
export async function connect(role='student'){if(!configured)throw Error('尚未設定 Firebase'); if(sdk)return sdk;const base='https://www.gstatic.com/firebasejs/12.6.0/';const [app,auth,db]=await Promise.all(['firebase-app.js','firebase-auth.js','firebase-database.js'].map(x=>import(base+x)));const a=app.initializeApp(firebaseConfig,role);sdk={...auth,...db,auth:auth.getAuth(a),db:db.getDatabase(a)};return sdk;}
export const idKey=`psych:${activityId}:identity`;
export const stateKey=(c,s)=>`psych:${activityId}:${c}:${s}`;
export function readLocal(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
export function writeLocal(key,v){try{localStorage.setItem(key,JSON.stringify(v));return true;}catch{return false;}}
