import{c as r}from"./index-iFxfaPDj.js";import{r as o,j as t}from"./react-C58kSzQO.js";import{C as x}from"./exerciseMedia-Cb8sxV4Q.js";/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=r("ListChecks",[["path",{d:"m3 17 2 2 4-4",key:"1jhpwq"}],["path",{d:"m3 7 2 2 4-4",key:"1obspn"}],["path",{d:"M13 6h8",key:"15sg57"}],["path",{d:"M13 12h8",key:"h98zly"}],["path",{d:"M13 18h8",key:"oe0vm4"}]]);/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const b=r("Wrench",[["path",{d:"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",key:"cbrjhi"}]]);function N({cards:e,initialOpenId:h,ariaLabel:p}){var l;const[n,k]=o.useState(h??((l=e[0])==null?void 0:l.id)??null),d=o.useId(),c=e.findIndex(a=>a.id===n);return t.jsx("section",{className:"card-stack","aria-label":p,"data-testid":"card-stack",children:e.map((a,i)=>{const s=a.id===n,m=s?0:i>c?i-Math.max(c,-1):c===-1?i+1:0;return t.jsxs("article",{className:`card-stack__card${s?" is-open":" is-stacked"}`,style:{"--stack-depth":Math.min(m,3)},"data-testid":`stack-card-${a.id}`,children:[t.jsx("h2",{className:"card-stack__heading",children:t.jsxs("button",{type:"button",className:"card-stack__toggle","aria-expanded":s,"aria-controls":`${d}-${a.id}`,onClick:()=>k(s?null:a.id),"data-testid":`stack-toggle-${a.id}`,children:[a.icon,t.jsx("span",{className:"card-stack__title",children:a.title}),t.jsx(x,{size:20,className:"card-stack__chevron","aria-hidden":"true"})]})}),t.jsx("div",{className:"card-stack__body",id:`${d}-${a.id}`,role:"region","aria-label":a.title,hidden:!s,children:t.jsx("div",{className:"card-stack__inner",children:a.content})})]},a.id)})})}export{N as C,y as L,b as W};
