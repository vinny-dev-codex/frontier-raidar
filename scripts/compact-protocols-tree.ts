import {readFile,writeFile} from 'node:fs/promises';
import {getPrivateEnv} from '../src/lib/env';
async function main(){
 const root='E:/AI/Codex/ReadingPrototype/protocols',env=getPrivateEnv();
 const r=JSON.parse(await readFile(root+'/tree-deepseek-result.json','utf8'));
 const response=await fetch(env.DEEPSEEK_BASE_URL+'/responses',{method:'POST',headers:{Authorization:'Bearer '+env.DEEPSEEK_API_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(180000),body:JSON.stringify({model:env.DEEPSEEK_MODEL,reasoning:{effort:'none'},max_output_tokens:8000,text:{format:{type:'json_object'}},input:[{role:'system',content:'Return JSON with EXACT shape: {""diagram"": {""overview"": [""Chinese overview Mermaid"", ""English overview Mermaid""], ""branches"": [{""id"":""p_sleep"",""label"":[""睡眠"",""Sleep""],""mermaid"":[""Chinese newline separated branch edges"",""English newline separated branch edges""],""evidence"":[{""unitId"":""id"",""anchor"":""source exact quote""}]}],""provenance"":{}}}. branches MUST remain an ARRAY of seven objects, overview MUST remain two language strings, mermaid MUST remain two language strings. Do not collapse diagram into a string or branches into an object. Preserve the input schema verbatim, just condense mermaid strings. Return no explanation. Your previous tree has 43 leaves and is too tall to read in the browser. Condense this data to 20-26 TOTAL keyword leaves, seven parent chapters unchanged. This is a hard canvas density budget. Different chapter counts according to substance, not every chapter two. Pick most essential mechanisms and practical frameworks from existing keywords; combine closely related concepts when meaningful, drop minor details/repetition. Natural concise concepts, not obscure isolated words. Preserve provenance/evidence EXACTLY and exact chapter IDs/rounded syntax/constant toggle tokens/bilingual schema. Pure hierarchy needs no generic relationship labels. No other modifications. Count actual edge statements before returning. Over26 leaves fails validation.'},{role:'user',content:JSON.stringify(r.diagram)}]})});
 const p=await response.json();if(!response.ok)throw Error('API '+response.status+' '+JSON.stringify(p.error));
 const output=p.output_text??p.output?.flatMap((x:{content?:{text?:string}[]})=>x.content??[]).find((x:{text?:string})=>x.text)?.text;
 await writeFile(root+'/compact-tree-response.json',output);
 const diagram=JSON.parse(output).diagram;
 const counts=diagram.branches.map((b:{mermaid:string[]})=>b.mermaid[0].split('\n').filter(Boolean).length);
 if(counts.reduce((a:number,b:number)=>a+b,0)>26||new Set(counts).size===1)throw Error('Density/count check failed '+counts);
 r.diagram=diagram;
 await writeFile(root+'/tree-deepseek-result.json',JSON.stringify(r,null,2));
 console.log('DeepSeek leaf counts:',counts);
}
main().catch(e=>{console.error(e.message);process.exitCode=1});


