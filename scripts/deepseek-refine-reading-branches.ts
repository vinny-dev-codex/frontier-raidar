import {readFile,writeFile} from "node:fs/promises";
import {getPrivateEnv} from "../src/lib/env";
async function main(){
 const path="src/lib/reading-diagrams.ts",env=getPrivateEnv(),content=await readFile(path,"utf8");
 const response=await fetch(env.DEEPSEEK_BASE_URL+"/responses",{
  method:"POST",headers:{Authorization:"Bearer "+env.DEEPSEEK_API_KEY,"Content-Type":"application/json"},signal:AbortSignal.timeout(180000),
  body:JSON.stringify({model:env.DEEPSEEK_MODEL,reasoning:{effort:"none"},max_output_tokens:15000,text:{format:{type:"json_object"}},
   input:[{role:"system",content:`Repair YOUR reading-diagrams.ts only. Return JSON {"content":"COMPLETE corrected TypeScript file","decisions":["brief notes"]}. Preserve public functions, Protocols data helper/content, diagram topology and language behavior.
Validation found 2 unmet requests:
1. All expandable primary/topic nodes created in createReadingDiagram's node() helper must be dark gray / white like Mirrorworld. Current class assignment only marks identity/habit/compound and mirror/choice. Add :::anchor to EVERY node emitted by node() (both shapes). Leaves remain :::detail, inverse leaves :::contrast. Never mark leaf nodes dark.
2. HABITS_DIAGRAM and FUTURE_DIAGRAM branch details must each have at most TWO essential short keyword leaves. Some still have three (mirror,work,economy,industry,innovation,etc). Choose the best two, or merge tightly related concepts into a short combined keyword. You choose the semantic edits. Keep 2-8 Chinese chars or 1-4 English words per leaf. No chapter numbers/prose. Branch habit can have its one overview phrase. Do NOT modify the DeepSeek Protocols JSON or helper to force its 3-leaf chapters to 2, since Protocols separately allows 2-3 from its own generated source.
Return actual complete code implementing both. No other changes/refactoring.`},{role:"user",content}]})
 });
 const p=await response.json();if(!response.ok)throw Error("API status "+response.status);
 const output=p.output_text??p.output?.flatMap((x:{content?:{text?:string}[]})=>x.content??[]).find((x:{text?:string})=>x.text)?.text;
 const result=JSON.parse(output);
 if(!result.content?.includes("createProtocolsDiagram"))throw Error("Missing helper");
 await writeFile("E:/AI/Codex/ReadingPrototype/protocols/deepseek-branches-fix.json",JSON.stringify({...result,model:env.DEEPSEEK_MODEL,usage:p.usage},null,2));
 console.log(result.decisions);
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
