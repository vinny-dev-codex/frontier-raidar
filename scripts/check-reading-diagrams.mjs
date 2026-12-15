import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { createReadingDiagram,createProtocolsDiagram,HABITS_DIAGRAM,FUTURE_DIAGRAM,readingTopics,protocolTopics,HABIT_LINKS,METHOD_LINKS,FUTURE_LINKS,PROTOCOL_LINKS } from "../src/lib/reading-diagrams.ts";
import {createDisquietDiagram,DISQUIET_DIAGRAM,disquietTopics,MOTIFS} from "../src/lib/disquiet-diagram.ts";
import {topicReferences} from "../src/lib/reading-network.ts";

function checkNetwork(mermaidSource, topics, relations, expanded, label) {
  const topicIds = new Set(topics.map(({ id }) => id));
  const nodes = [...mermaidSource.matchAll(/^(\w+)[[(]+"[^"\n]*"[\])]+:::anchor$/gm)];
  assert.deepEqual(new Set(nodes.map(([, id]) => id)), topicIds);
  assert.equal(nodes.length, topics.length, `${label}: each topic should occupy one card`);
  const linked = new Set();
  const keywords = new Set(topicIds);
  for (const [, from, to] of mermaidSource.matchAll(/(?=(\b\w+)\s+(?:\w+@)?(?:-->|---|-\.->)\|"[^"\n]+"\|\s+(\w+))/g)) {
    assert(topicIds.has(from) && topicIds.has(to), `${label}: only topics should have diagram edges`);
    linked.add(from);
    linked.add(to);
  }
  if (expanded) {
    for (const topic of topics) {
      const references = topicReferences(topic.details, topics, relations, 0);
      topic.details.forEach(({ id, label }, index) => {
        keywords.add(id);
        const target = topics.find((other) => other.id === references[index][0]?.target);
        const parent = new RegExp(`^${topic.id} (?:-->|---) ${id}\\["([^"\\n]*)"\\]:::detail$`, "m");
        const branch = mermaidSource.match(parent);
        assert(branch?.[1].includes(label), `${label} should be a branch of ${topic.title}`);
        if (!target || target.id === topic.id) return;
        linked.add(id);
        linked.add(target.id);
      });
    }
  }
  assert(keywords.size >= topics.length && linked.size / keywords.size > 0.5, `${label}: ${linked.size}/${keywords.size}`);
  return `${linked.size}/${keywords.size}`;
}
async function main(){
  const dom=new JSDOM("<!doctype html><html><body></body></html>");
  Object.assign(globalThis,{window:dom.window,document:dom.window.document});
  const {default:mermaid}=await import("mermaid");
  mermaid.initialize({startOnLoad:false,securityLevel:"strict"});
  let checks=0;
  for(const atomic of [true,false]){
    const data=atomic?HABITS_DIAGRAM:FUTURE_DIAGRAM;
    for(const view of [0,1])for(const lang of [0,1])for(const expanded of [false,true])for(const compact of [false,true]){
      const definition=createReadingDiagram(atomic,view,lang,new Set(expanded?Object.keys(data.branches):[]),compact);
      await mermaid.parse(definition);
      checks++;
    }
  }
  for(const view of [0,1])for(const lang of [0,1])for(const compact of [false,true]){
    for (const expanded of [false, true]) {
      await mermaid.parse(createDisquietDiagram(view,lang,compact,new Set(expanded ? Object.keys(DISQUIET_DIAGRAM.branches) : [])));
      checks++;
    }
  }
  const cases = [
    ["Atomic Habits", readingTopics(true,0,0), HABIT_LINKS, (open) => createReadingDiagram(true,0,0,open)],
    ["Atomic Habits · Methods", readingTopics(true,1,0), [...HABIT_LINKS,...METHOD_LINKS], (open) => createReadingDiagram(true,1,0,open)],
    ["The Next 5,000 Days", readingTopics(false,0,0), FUTURE_LINKS, (open) => createReadingDiagram(false,0,0,open)],
    ["The Book of Disquiet", disquietTopics(0), MOTIFS, (open) => createDisquietDiagram(0,0,false,open)],
    ["The Book of Disquiet · Tensions", disquietTopics(0), MOTIFS, (open) => createDisquietDiagram(1,0,false,open)],
    ["Protocols", protocolTopics(0), PROTOCOL_LINKS, (open) => createProtocolsDiagram(0,open)],
  ];
  for (const [label, topics, relations, source] of cases) {
    const ids = topics.map(({ id }) => id);
    console.log(`${label}: ${checkNetwork(source(new Set()), topics, relations, false, label)} overview, ${checkNetwork(source(new Set(ids)), topics, relations, true, label)} expanded`);
  }
  console.log(checks+" generated diagrams passed Mermaid parsing.");
  dom.window.close();
}
main().catch(e=>{console.error(e);process.exitCode=1;});
