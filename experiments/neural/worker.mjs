// Loaded only after explicit activation. No remote runtime resources or query APIs.
import {env, pipeline} from '/vendor/transformers.min.js';

env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = '/';
env.useBrowserCache = false;
env.useFSCache = false;
env.backends.onnx.wasm.wasmPaths = '/vendor/';
env.backends.onnx.wasm.numThreads = 1; // Works without SharedArrayBuffer or cross-origin isolation.
env.backends.onnx.wasm.proxy = false; // Already in this Worker.
if ('useWasmCache' in env) env.useWasmCache = false;

const model = '/model';
const featureOpts = Object.freeze({pooling:'mean', normalize:true});
let extractor;
async function getExtractor() {
  return extractor ??= pipeline('feature-extraction',model,{device:'wasm',dtype:'q8',local_files_only:true,
    progress_callback: e => postMessage({type:'progress',status:e.status,file:e.file,loaded:e.loaded,total:e.total})});
}
async function vectors(texts, prefix) {
  const f = await getExtractor();
  const values = texts.map(t=>prefix+String(t).replaceAll('\u0000','').slice(0,1800));
  return (await f(values,featureOpts)).tolist();
}
self.onmessage = async ({data: m}) => {
  const start = performance.now(), id = m?.id;
  try {
    if (m.op === 'init') {
      await getExtractor();
      postMessage({id,type:'ready',elapsedMs:performance.now()-start});
      return;
    }
    if (!['query','passage'].includes(m.op) || !Array.isArray(m.texts) || !m.texts.length || m.texts.length>16) throw Error('Lote inválido.');
    const result = await vectors(m.texts,m.op==='query'?'query: ':'passage: ');
    postMessage({id,type:'vectors',vectors:result,elapsedMs:performance.now()-start});
  } catch (e) {
    if (!extractor) extractor = null;
    postMessage({id,type:'error',reason:String(e?.message || e)});
  }
};
