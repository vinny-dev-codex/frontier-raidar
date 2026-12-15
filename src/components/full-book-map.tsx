"use client";

import { useId, useState } from "react";
import styles from "./full-book-map.module.css";

type Pair = string[];
type Detail = {label:Pair; summary:Pair; unitId:string; anchor:string; nuance:Pair; locator:Pair};
export type FullBookGraph = {
  id:string;question:Pair;synopsis:Pair;structure:Pair;
  topics:{id:string;title:Pair;relation:Pair;details:Detail[]}[];
  edges:{from:string;to:string;label:Pair;kind:string;explanation:Pair;unitIds:string[]}[];
};

export function FullBookMap({graph,title,author,lang,close}:{graph:FullBookGraph;title:Pair;author:string;lang:0|1;close:()=>void}) {
  const [open,setOpen]=useState<Set<string>>(new Set());
  const [detail,setDetail]=useState<Detail>();
  const [connection,setConnection]=useState<number>();
  const [zoom,setZoom]=useState(1);
  const marker=useId().replace(/:/g,"");
  const selected=connection===undefined?undefined:graph.edges[connection];
  const half=Math.ceil(graph.topics.length/2);
  const rowHeights=Array.from({length:half},(_,r)=>{
    const pair=[graph.topics[r],graph.topics[r+half]].filter(Boolean);
    const height=Math.max(92,...pair.map(t=>open.has(t.id)?t.details.length*54+24:92));
    return height;
  });
  const rows=rowHeights.map((height,r)=>({y:45+rowHeights.slice(0,r).reduce((sum,h)=>sum+h+28,0)+height/2,height}));
  const height=65+rowHeights.reduce((sum,h)=>sum+h+28,0), center=height/2;
  const position=(index:number)=>({x:index<half?445:955,y:rows[index%half].y});
  const positions=new Map(graph.topics.map((t,i)=>[t.id,position(i)]));
  const toggle=(id:string)=>setOpen(prev=>{const next=new Set(prev);if(next.has(id))next.delete(id);else next.add(id);return next;});
  return <section className={styles.map}>
    <header className={styles.toolbar}>
      <button onClick={close}>← {lang?"Books":"书架"}</button>
      <span>{title[lang]} <small>{author}</small></span>
      <div className={styles.zoom}><button aria-label={lang?"Zoom out":"缩小导图"} disabled={zoom<=1} onClick={()=>setZoom(Math.max(1,zoom-.25))}>−</button><button aria-label={lang?"Zoom in":"放大导图"} disabled={zoom>=2} onClick={()=>setZoom(Math.min(2,zoom+.25))}>+</button></div>
      <button onClick={()=>setOpen(open.size===graph.topics.length?new Set():new Set(graph.topics.map(t=>t.id)))}>{open.size===graph.topics.length?(lang?"Collapse all":"全部折叠"):(lang?"Expand all":"全部展开")}</button>
    </header>
    <div className={styles.canvasScroll}>
      <svg className={styles.canvas} style={{width:zoom*100+"%"}} viewBox={`0 0 1400 ${height}`} role="group" aria-label={title[lang]}>
        <defs><marker id={marker} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z"/></marker></defs>
        {graph.topics.map((t,i)=>{
          const {x,y}=position(i),left=i<half,dir=left?-1:1;
          const rootX=700+dir*107,nodeX=x-dir*96;
          return <g key={t.id} className={selected&&(selected.from===t.id||selected.to===t.id)?styles.highlight:undefined}>
            <path className={styles.trunk} d={`M${rootX} ${center} C${rootX+dir*60} ${center} ${nodeX-dir*40} ${y} ${nodeX} ${y}`} markerEnd={`url(#${marker})`}/>
            <foreignObject x={x-95} y={y-29} width="190" height="60">
              <button className={styles.topic} onClick={()=>toggle(t.id)} aria-expanded={open.has(t.id)}><span>{t.title[lang]}</span><small>{open.has(t.id)?"−":"+"}</small></button>
            </foreignObject>
            <foreignObject x={x-100} y={y+34} width="200" height="68"><div className={styles.relation}>{t.relation[lang]}</div></foreignObject>
            {open.has(t.id)&&t.details.map((d,j)=>{
              const dy=y-(t.details.length-1)*27+j*54,dx=left?110:1290,leafEdge=left?215:1185;
              return <g key={d.unitId+"-"+j}>
                <path className={styles.twig} d={`M${x+dir*95} ${y} C${x+dir*130} ${y} ${leafEdge-dir*25} ${dy} ${leafEdge} ${dy}`} markerEnd={`url(#${marker})`}/>
                <foreignObject x={dx-103} y={dy-23} width="206" height="48"><button className={styles.leaf} onClick={()=>setDetail(d)} title={d.locator[lang]}>{d.label[lang]}<small>↗</small></button></foreignObject>
              </g>;
            })}
          </g>;
        })}
        {selected&&(()=>{
          const a=positions.get(selected.from)!,b=positions.get(selected.to)!;
          const ax=a.x+(a.x<700?-100:100),bx=b.x+(b.x<700?-100:100);
          const bend=Math.min(a.y,b.y)-70;
          return <g className={styles.cross}><path d={`M${ax} ${a.y-28} Q${ax} ${bend} 700 ${bend} Q${bx} ${bend} ${bx} ${b.y-28}`} markerEnd={`url(#${marker})`}/><text x="700" y={bend-10} textAnchor="middle">{selected.label[lang]}</text></g>;
        })()}
        <foreignObject x="590" y={center-66} width="220" height="134"><div className={styles.root}><small>{lang?"READING QUESTION":"阅读主线"}</small><strong>{graph.question[lang]}</strong></div></foreignObject>
      </svg>
    </div>
    <div className={styles.connections}>
      <span>{lang?"Connections":"主题关联"}</span>
      <div>{graph.edges.map((e,i)=><button key={i} aria-pressed={connection===i} onClick={()=>setConnection(connection===i?undefined:i)}>{e.kind==="tension"?"↔":"→"} {e.label[lang]}</button>)}</div>
      {selected&&<p>{selected.explanation[lang]}</p>}
    </div>
    <details className={styles.structure}><summary>{lang?"About this edition and its structure":"本版结构与阅读顺序"}</summary><p>{graph.structure[lang]}</p><p>{graph.synopsis[lang]}</p></details>
    {detail&&<aside className={styles.evidence} role="region" aria-label={lang?"Source detail":"原文定位"}>
      <button className={styles.close} onClick={()=>setDetail(undefined)} aria-label={lang?"Close source":"关闭原文定位"}>×</button>
      <small>{detail.locator[lang]}</small><h3>{detail.label[lang]}</h3><p>{detail.summary[lang]}</p><blockquote>{detail.anchor}</blockquote>{graph.id==="protocols"&&<p className={styles.nuance}>{detail.nuance[lang]}</p>}
    </aside>}
  </section>;
}
