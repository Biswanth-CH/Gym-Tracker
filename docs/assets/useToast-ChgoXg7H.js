import{a,j as t,r as o}from"./react-C58kSzQO.js";import{I as l}from"./InfoHint-jEUF3SzG.js";import{c as u,C as d}from"./index-Djyk106R.js";/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const m=u("CircleAlert",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"12",x2:"12",y1:"8",y2:"12",key:"1pkeuh"}],["line",{x1:"12",x2:"12.01",y1:"16",y2:"16",key:"4dfq90"}]]),x={success:d,error:m,info:l};function w({toast:e}){const s=e?x[e.tone]:null;return a.createPortal(t.jsx("div",{className:"toast-region",role:"status","aria-live":"polite",children:e&&s&&t.jsxs("div",{className:`toast toast--${e.tone}`,children:[t.jsx(s,{size:20,"aria-hidden":"true"}),t.jsx("span",{children:e.message})]},e.id)}),document.body)}const f=2600;function h(){const[e,s]=o.useState(null),r=o.useRef(void 0),c=o.useCallback((n,i="success")=>{window.clearTimeout(r.current),s({id:Date.now(),message:n,tone:i}),r.current=window.setTimeout(()=>s(null),f)},[]);return o.useEffect(()=>()=>window.clearTimeout(r.current),[]),{toast:e,showToast:c}}export{w as T,h as u};
