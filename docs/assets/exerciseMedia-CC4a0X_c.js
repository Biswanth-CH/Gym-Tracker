import{c}from"./index-Djyk106R.js";/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const p=c("ChevronDown",[["path",{d:"m6 9 6 6 6-6",key:"qrunsl"}]]),n="https://exercise-dataset.com/",l="exercise-images/custom/";function b(e){const r=e.customId??e.repdbId;if(!r)return[];const s=e.customId?"custom":"repdb",o=t=>s==="custom"?`${l}${r}-${t}.svg`:`${n}images/flat/${r}-${t}.webp`,a=e.poseCount===1?[{key:"main",label:e.mainLabel??"Position",url:o("main"),source:s}]:[{key:"start",label:"Start",url:o("start"),source:s},{key:"peak",label:"Peak",url:o("peak"),source:s}];for(const t of e.alternates??[])a.push({key:t.repdbId,label:t.label,url:`${n}images/flat/${t.repdbId}-main.webp`,source:"repdb"});return a}export{p as C,b as g};
