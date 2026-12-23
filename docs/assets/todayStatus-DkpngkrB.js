import{c as n,j as r,d as o}from"./index-k2K4LDZE.js";/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const s=n("Plus",[["path",{d:"M5 12h14",key:"1ays0h"}],["path",{d:"M12 5v14",key:"s699le"}]]);function u(e){return e==="ATTENDED"?{text:"Eeroju Vella 🥳",tone:"success"}:e==="MISSED"?{text:"Eeroju Vellala 😞",tone:"danger"}:{text:"Eeroju gym ki vellava?",tone:"neutral"}}function c(e){return e?{text:"Eeroju weight",tone:"success"}:{text:"Eeroju weight entha?",tone:"neutral"}}function g(e,t){return e.get(t)??null}function d(e){const t=e.attendanceMarkable?2:1,a=(e.attendanceMarkable&&e.attendance?1:0)+(e.hasWeight?1:0);return a===t?{label:"Logged data",tone:"success",done:a,total:t}:a>0?{label:"Logged partially!",tone:"warning",done:a,total:t}:{label:"Log today",tone:"danger",done:a,total:t}}function i(e,t){return`${r(o(e,"KG",t))} ${t==="KG"?"kg":"lb"}`}export{s as P,u as a,d as b,i as f,g as t,c as w};
