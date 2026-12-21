// Results that reach the page BEFORE the answer to their own Run request.
//
// Pressing Run sends the prompt and waits for the server's answer (the job id).
// A node whose result is already in ComfyUI's cache is done in milliseconds, so
// its `executed` message can arrive before that answer. Core does not know the
// job yet, cannot tell which workflow tab it belongs to, and drops the message
// without calling node.onExecuted (frontend 1.61, src/scripts/app.ts). The run
// is right, but the node keeps its old result or stays empty: Show Text had an
// empty box in the EP48 video (2026-12-21), and every node that shows a run
// through onExecuted could.
//
// So: while a Run request waits for its answer, the results core refused are
// kept, and once the answer is here (core has then registered the job) they go
// to our nodes through the same onExecuted core would have called.
//   - Only results core REFUSED: core stores a new object in app.nodeOutputs
//     for every result it takes, so a changed object = already delivered. An
//     older frontend that never refuses is left alone.
//   - Only Pixaroma nodes. Nodes that listen to the raw `executed` event never
//     had the problem.
//   - A Run whose tab was left in the meantime is filed for that tab
//     (run_tab.mjs hands it out when the tab opens again).
import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";

const MAX_JOBS = 50;   // jobs we never asked for (another tab's) are dropped with the oldest

let waiting = 0;            // Run requests without an answer yet
const refused = new Map();  // job id -> Map(execution id -> newest output)

// The node an execution id names in the OPEN workflow: "5", or "12:5" for node
// 5 inside the subgraph of node 12.
function nodeByExecutionId(executionId) {
  let graph = app.rootGraph || app.graph, node = null;
  for (const id of String(executionId).split(":")) {
    node = graph?.getNodeById?.(id) ?? graph?.getNodeById?.(Number(id)) ?? null;
    if (!node) return null;
    graph = node.subgraph;
  }
  return node;
}

// What core holds for that node now (keyed "id", or "<subgraph uuid>:id").
function coreOutput(node) {
  if (!node) return undefined;
  const root = app.rootGraph || app.graph;
  const inside = node.graph && node.graph !== root && node.graph.id;
  return app.nodeOutputs?.[inside ? `${node.graph.id}:${node.id}` : String(node.id)];
}

function keepRefused({ detail }) {
  const output = detail?.output, job = detail?.prompt_id, id = detail?.display_node || detail?.node;
  if (!waiting || !job || id == null || !output || typeof output !== "object") return;
  const node = nodeByExecutionId(id);
  const before = coreOutput(node);
  // Decided after core's own listener had its turn.
  queueMicrotask(() => {
    let results = refused.get(job);
    if (node && coreOutput(node) !== before) { results?.delete(String(id)); return; }
    if (!results) {
      refused.set(job, (results = new Map()));
      if (refused.size > MAX_JOBS) refused.delete(refused.keys().next().value);
    }
    results.set(String(id), output);
  });
}

// The tab a Run belongs to. Core picks it BEFORE it builds the prompt, and that
// can take seconds (Load 3D uploads its picture there), so by now another tab
// may be open: go by the workflow id inside the prompt itself. That is the
// GRAPH's id; core gives the tab's saved state another one when a file's id is
// not a UUID, so both are asked. null = that tab is gone, and its result must
// not land on a stranger with the same node id.
function ownerOfPrompt(prompt) {
  const ws = app.extensionManager?.workflow;
  const active = ws?.activeWorkflow ?? undefined, id = prompt?.workflow?.id;
  const isIts = (w) => w?.graph?.id === id || w?.activeState?.id === id;
  if (!id || !active?.activeState?.id || isIts(active) || (app.rootGraph || app.graph)?.id === id) return active;
  return (ws.openWorkflows || []).find(isIts) ?? null;
}

// Run `fn` as a task of its own. Not setTimeout: a browser holds timers back in
// a background page, and an older result then landed after a newer one.
function nextTask(fn) {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => { port1.close(); fn(); };
  port2.postMessage(0);
}

function handOut(job, owner, fileForTab) {
  const results = refused.get(job);
  if (!results) return;
  refused.delete(job);
  if (owner === null) return;
  const open = app.extensionManager?.workflow?.activeWorkflow;
  for (const [id, output] of results) {
    try {
      if (owner && owner !== open) { fileForTab(owner, id, output); continue; }
      const node = nodeByExecutionId(id);
      if (!String(node?.comfyClass || node?.type || "").includes("Pixaroma")) continue;
      node.onExecuted?.(output);
    } catch (e) {
      console.error("[Pixaroma] a run's result could not be shown on node", id, e);
    }
  }
}

/**
 * Called once, by run_tab.mjs.
 * `fileForTab(workflow, executionId, output)` stores a result for a tab that is
 * not the open one.
 */
export function installEarlyResults(fileForTab) {
  if (api._pixEarlyResults || typeof api.queuePrompt !== "function") return;
  api._pixEarlyResults = true;
  // capture = before core's listener, whatever the order they were added in.
  api.addEventListener("executed", keepRefused, { capture: true });
  const send = api.queuePrompt;
  api.queuePrompt = async function (...args) {
    const owner = ownerOfPrompt(args[1]);
    let job = null;
    waiting++;
    try {
      const answer = await send.apply(this, args);
      job = answer?.prompt_id;
      return answer;
    } finally {
      // A task later: core registers the job right after this returns.
      nextTask(() => {
        waiting--;
        if (job) handOut(job, owner, fileForTab);
        if (!waiting) refused.clear();
      });
    }
  };
}
