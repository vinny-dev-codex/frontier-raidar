import {JSDOM} from "jsdom";
import {createProtocolsDiagram,PROTOCOLS_DIAGRAM} from "../src/lib/reading-diagrams.ts";
async function main(){
 const dom=new JSDOM("<html><body></body></html>");
 Object.assign(globalThis,{window:dom.window,document:dom.window.document});
 const {default:mermaid}=await import("mermaid");
 mermaid.initialize({startOnLoad:false,securityLevel:"strict"});
 const ids=PROTOCOLS_DIAGRAM.branches.map(b=>b.id);
 let checked=0;
 for(let subset=0;subset<(1<<ids.length);subset++){
  const open=new Set(ids.filter((_,i)=>subset&(1<<i)));
  for(const lang of [0,1])for(const compact of [false,true]){
   await mermaid.parse(createProtocolsDiagram(lang,open,compact));
   checked++;
  }
 }
 console.log(checked+" Protocols language/layout/expansion combinations passed Mermaid parsing.");
 dom.window.close();
}
main().catch(e=>{console.error(e);process.exitCode=1;});
