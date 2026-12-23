import{j as o}from"./react-C58kSzQO.js";import{c as u}from"./index-CVrU7LjX.js";/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const l=u("ArrowLeft",[["path",{d:"m12 19-7-7 7-7",key:"1l729n"}],["path",{d:"M19 12H5",key:"x3x0zl"}]]);function m({label:t,onClick:s}){return o.jsxs("button",{type:"button",className:"back-button",onClick:s,children:[o.jsx(l,{size:20,"aria-hidden":"true"}),o.jsx("span",{children:t})]})}const c="https://exercise-dataset.com/",i="exercise-images/custom/";function d(t){const s=t.customId??t.repdbId;if(!s)return[];const r=t.customId?"custom":"repdb",a=e=>r==="custom"?`${i}${s}-${e}.svg`:`${c}images/flat/${s}-${e}.webp`,n=t.poseCount===1?[{key:"main",label:t.mainLabel??"Position",url:a("main"),source:r}]:[{key:"start",label:"Start",url:a("start"),source:r},{key:"peak",label:"Peak",url:a("peak"),source:r}];for(const e of t.alternates??[])n.push({key:e.repdbId,label:e.label,url:`${c}images/flat/${e.repdbId}-main.webp`,source:"repdb"});return n}export{m as B,d as g};
