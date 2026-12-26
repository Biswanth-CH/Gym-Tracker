import{r,j as n}from"./react-C58kSzQO.js";import{c as u,r as i}from"./index-Djyk106R.js";/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=u("ArrowLeft",[["path",{d:"m12 19-7-7 7-7",key:"1l729n"}],["path",{d:"M19 12H5",key:"x3x0zl"}]]),l=200;function x(t){const[e,s]=r.useState(!1),o=r.useRef(t);return r.useEffect(()=>{const a=o.current&&!t&&i()!=="off";if(o.current=t,s(a),!a)return;const c=window.setTimeout(()=>s(!1),l);return()=>window.clearTimeout(c)},[t]),e}function p({label:t,onClick:e}){return n.jsxs("button",{type:"button",className:"back-button",onClick:e,children:[n.jsx(f,{size:20,"aria-hidden":"true"}),n.jsx("span",{children:t})]})}export{p as B,l as E,x as u};
