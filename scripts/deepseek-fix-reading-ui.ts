import {readFile,writeFile} from "node:fs/promises";
import {getPrivateEnv} from "../src/lib/env";
async function main(){
 const env=getPrivateEnv(),path="src/components/mermaid-reading-map.tsx",content=await readFile(path,"utf8");
 const response=await fetch(env.DEEPSEEK_BASE_URL+"/responses",{
  method:"POST",headers:{Authorization:"Bearer "+env.DEEPSEEK_API_KEY,"Content-Type":"application/json"},signal:AbortSignal.timeout(180000),
  body:JSON.stringify({model:env.DEEPSEEK_MODEL,reasoning:{effort:"none"},max_output_tokens:16000,text:{format:{type:"json_object"}},
   input:[{role:"system",content:`You are repairing YOUR implementation from validation feedback. Return JSON {"content":"full corrected TSX","decisions":["brief actual fixes"]}. All code must be authored by you. Only repair this component, no unrelated changes.
MANDATORY FAILURES:
1. Missing imports HABITS_DIAGRAM and FUTURE_DIAGRAM from "@/lib/reading-diagrams" cause TS2304, v unknown, category any and view implicit any. Restore needed imports. Category UI was requested DELETED. Remove BOOK_DIAGRAM_POLICIES import, category local, and author suffix. Header must display author ONLY.
2. CRITICAL your effect useEffect(()=>{initialized.current=false;prevViewport.current=undefined;},[source]) resets on EVERY branch toggle. Delete it. Do not replace it with a reset keyed to source/open/image. Folding must preserve EXACT camera transform.
3. Need fit on successful FIRST SVG or actual view/lang/compact context change only. A robust minimal approach: keep a renderedContext ref. In async render success, record a key of view/lang/compact along with the committed SVG BEFORE setImage. In the SVG effect combine this committed context with measured viewport dimensions for the existing prevViewport key. Don't use open/source in this key. When a new SVG has same context and viewport dimensions, NEVER call fit. Initial ResizeObserver callbacks after re-observe must compare dimensions/context and skip if same. Explicit Fit/zoom remains. A tab change fits the new SVG, not the previous SVG during pending render.
4. Context state captured by render effect must have correct effect dependencies (view/lang/compact or equivalent). Avoid stale responses. Branch labels should be stable across camera rerenders to avoid needless SVG effect/observer recreation. Keep focus restoration after freshly inserted SVG so keyboard Enter can toggle repeatedly.
5. Footer and SVG export already removed; keep them removed. Keep title centered.
Return the COMPLETE corrected component with actual working code. Preserve event delegation for namespaced Mermaid 11 node IDs, protocols helper, and all book distinctions.`},{role:"user",content}]})
 });
 const p=await response.json();if(!response.ok)throw Error("API status "+response.status);
 const output=p.output_text??p.output?.flatMap((x:{content?:{text?:string}[]})=>x.content??[]).find((x:{text?:string})=>x.text)?.text;
 const result=JSON.parse(output);
 if(!result.content?.includes("export function MermaidReadingMap"))throw Error("Missing corrected component");
 await writeFile("E:/AI/Codex/ReadingPrototype/protocols/deepseek-ui-fix.json",JSON.stringify({...result,model:env.DEEPSEEK_MODEL,usage:p.usage},null,2));
 console.log(result.decisions);
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
