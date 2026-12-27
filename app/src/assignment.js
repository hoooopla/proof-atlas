// Only read recognized assignment files. Never scan submission contents.
export async function readAssignment(files) {
  const folder = files.some(file => file.webkitRelativePath);
  const graphs = [], references = [];
  for (const file of files) {
    const path = file.webkitRelativePath || file.name;
    const dir = path.slice(0, -file.name.length);
    if (folder && /\/(submissions?|originals?|raw|student[-_]answers?)\//i.test(dir)) continue;
    const name = file.name.toLowerCase();
    let kind;
    if (/^policy\.ya?ml$/.test(name)) kind = "Policy";
    else if (/^verification\.(md|ya?ml)$/.test(name)) kind = "Verification";
    else if (/^mappings?\.(ya?ml|jsonl?|csv|md)$/.test(name) ||
             /\/mappings?\/$/i.test(dir) && /\.(ya?ml|jsonl?|csv|md)$/.test(name)) kind = "Mappings";
    if (kind) {
      references.push({ kind, file, path, dir: dir.replace(/mappings?\/$/i, "") });
    } else if (folder ? /^(solution|graph)\.ya?ml$/.test(name) : /\.ya?ml$/.test(name)) {
      graphs.push({ file, dir, path });
    }
  }
  if (!graphs.length) throw Error("Select an assignment containing solution.yaml or graph.yaml, or open a graph YAML file.");
  if (!folder && graphs.length > 1 && references.length)
    throw Error("Open the assignment folder to match these references to the right problems.");
  if (folder) graphs.sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }));
  const dirs = new Set(graphs.map(g => g.dir));
  const root = folder ? graphs[0].path.split("/")[0] + "/" : "";
  for (const ref of references) {
    if (ref.dir !== root && !dirs.has(ref.dir)) continue;
    ref.text = await ref.file.text();
  }
  return Promise.all(graphs.map(async ({ file, dir, path }) => ({
    source: await file.text(), name: file.name,
    label: dir ? (graphs.filter(g => g.dir === dir).length > 1 ? path : dir.slice(0,-1)) : null,
    references: references.filter(ref => ref.dir === root || ref.dir === dir)
  })));
}

export function reviewProgress({ report, verification }, selection) {
  const { nodes, edges } = report.graph;
  const items = [
    ...edges.map(({ id }) => ({ type: "edge", id, done: verification.edges.has(id) })),
    ...nodes.map(({ id }) => ({ type: "node", id, done: verification.nodes.has(id) }))
  ];
  const start = items.findIndex(item => item.type === selection?.type && item.id === selection.id) + 1;
  const next = items.slice(start).concat(items.slice(0, start)).find(item => !item.done);
  return { next, total: items.length, done: items.filter(item => item.done).length };
}
