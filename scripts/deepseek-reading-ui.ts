import {readFile,writeFile} from "node:fs/promises";
import {getPrivateEnv} from "../src/lib/env";
const paths=["src/components/mermaid-reading-map.tsx","src/components/mermaid-reading-map.module.css","src/lib/reading-diagrams.ts","src/components/books-view.tsx"];
async function main(){
  const env=getPrivateEnv(),files=[];
  for(const path of paths)files.push({path,content:await readFile(path,"utf8")});
  const protocols=JSON.parse(await readFile("src/data/protocols-deepseek-diagram.json","utf8"));
  const response=await fetch(env.DEEPSEEK_BASE_URL+"/responses",{
    method:"POST",headers:{Authorization:"Bearer "+env.DEEPSEEK_API_KEY,"Content-Type":"application/json"},signal:AbortSignal.timeout(240000),
    body:JSON.stringify({
      model:env.DEEPSEEK_MODEL,reasoning:{effort:"none"},max_output_tokens:24000,
      input:[{role:"system",content:`You are the implementer of ALL requested changes in a user's existing Next.js/React website. Return final file contents as JSON only: {"files":[{"path":"...","content":"..."}],"decisions":["brief Chinese implementation decisions"]}. Produce exactly the four supplied files. No other files. All implementation decisions and code changes must come from you. Apply Karpathy principles: smallest correct changes, preserve interfaces and surrounding behavior, no unrelated refactoring or dependencies.
Requests, all mandatory:
1. Expanding/collapsing one or all map sections MUST preserve the user's camera scale and pan. Currently fit() runs on every image render and ResizeObserver initialization. Fix both causes. Fit only initially, actual viewport resize or view/language/orientation change, or explicit Fit button. Do not reset on open-state changes. The SVG bounding dimensions change on folding; keep exact camera transform. Ensure lifecycle dependencies don't cause loops or stale rendering. Maintain keyboard activation and focus.
2. Delete entire footer including instructional text and Sources disclosure.
3. Delete SVG export button and export handler.
4. Delete category tag next to author; retain title and author. Keep title centered after removing right export.
5. All expandable main subtopics should be visually emphasized with dark gray and white text, like existing Mirrorworld. Keep leaves light gray and short. Keep the website grayscale aesthetic.
6. Simplify hardcoded Atomic Habits and Next 5000 Days child labels to only TWO essential keyword leaves per parent, Chinese about 2-8 chars, English about 1-4 words. Remove chapter numbers, prose, reader questions and repeated words from visible child labels. Preserve meaningful parent/edge semantics. A branch should be expanded as a compact group rather than spaghetti: adjust flowchart generation or Mermaid rank settings as needed, minimal changes, keep valid Mermaid. No speculative features.
7. Route Andrew D. Huberman's Protocols to this SAME MermaidReadingMap. Keep Fernando Pessoa on existing FullBookMap; don't modify his artifact or code. Remove obsolete Protocols FullBookMap data import/routing only.
8. Protocols content, hierarchy, relationships and Mermaid are supplied in protocols-deepseek-diagram.json, generated solely by you from full-book notes. Do not reuse hand-edited protocols-map.json. Consume its overview[lang], branches id,label,mermaid[lang], evidence. Add conditional visible branch additions when expanded and shared grayscale classDefs. Keep its author-generated content unchanged. Reuse existing shared Mermaid renderer instead of creating another framework. It can have one view "全书框架"/"Book framework". Branch nodes p_sleep, p_exercise,p_stress,p_nutrition,p_light,p_focus,p_growth must toggle. If compact use TB by replacing first flowchart direction. Plus/minus optional but accessible aria-expanded required.
9. Preserve existing createReadingDiagram signature/tests. You may add a helper export for Protocols in reading-diagrams.ts and adapt component selection minimally. Keep React 19 useRef initial arguments. Nodes use Mermaid 11 namespaced id PREFIX-flowchart-ID-N, bind to logical id correctly.
10. Keep all original ebook search, covers, navigation, inputs and notes unrelated to this map unchanged. No external fetch from frontend. Don't render API credentials, raw book text or implementation details.
11. There is NO generated camera test requirement that permits weakening behavior. Parent test will zoom then fold and compare exact transform. Need true fix. Initial layout must still fit correctly.
Include brief decisions describing actual approach. JSON strings must properly escape newlines/backslashes; no Markdown fences.`},{role:"user",content:JSON.stringify({files,protocols})}],
      text:{format:{type:"json_object"}}
    })
  });
  const payload=await response.json();
  if(!response.ok)throw Error("Model API status "+response.status);
  const output=payload.output_text??payload.output?.flatMap((x:{content?:{text?:string}[]})=>x.content??[]).find((x:{text?:string})=>x.text)?.text;
  const root="E:/AI/Codex/ReadingPrototype/protocols";
  await writeFile(root+"/deepseek-ui-response.txt",output);
  const result=JSON.parse(output);
  if(result.files.length!==paths.length||paths.some(p=>!result.files.some((f:{path:string})=>f.path===p)))throw Error("Unexpected output file scope");
  await writeFile(root+"/deepseek-ui-files.json",JSON.stringify({...result,model:env.DEEPSEEK_MODEL,usage:payload.usage,createdAt:new Date().toISOString()},null,2));
  console.log("DeepSeek authored",result.files.length,"implementation files.");
  console.log(result.decisions);
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
