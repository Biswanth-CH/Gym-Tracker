import{c as n,h as i}from"./index-iFxfaPDj.js";import{r as c,j as s}from"./react-C58kSzQO.js";import{c as u}from"./celebrate-ndG1W9y2.js";import{p as o}from"./useLatest-DzkJ-VyK.js";/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const k=n("ChartColumn",[["path",{d:"M3 3v16a2 2 0 0 0 2 2h16",key:"c24i48"}],["path",{d:"M18 17V9",key:"2bz60n"}],["path",{d:"M13 17V5",key:"1frdt8"}],["path",{d:"M8 17v-3",key:"17ska0"}]]),p=400;function E(e){const a=c.useRef(!1);return{press:(t,r)=>{a.current||(a.current=!0,i(t==="ATTENDED"?"success":t==="MISSED"?"warning":"tap"),r&&t&&u(t==="ATTENDED"?"party":"petals",r),Promise.allSettled([e(t),o(p)]).then(()=>{a.current=!1}))},isSaving:()=>a.current}}function v({size:e=16}){return s.jsx("svg",{className:"animated-check",width:e,height:e,viewBox:"0 0 24 24","aria-hidden":"true","data-testid":"animated-check",children:s.jsx("path",{d:"M5 12.5l4.5 4.5L19 7.5",pathLength:1})})}export{v as A,k as C,E as u};
