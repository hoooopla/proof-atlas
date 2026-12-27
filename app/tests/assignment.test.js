import test from "node:test";
import assert from "node:assert/strict";
import { readAssignment, reviewProgress } from "../src/assignment.js";

function file(path) {
  return { name: path.split("/").pop(), webkitRelativePath: path.includes("/") ? path : "",
    text: async () => path };
}

test("folder associates references by problem, shares policy, ignores unrelated files", async () => {
  const entries = await readAssignment([
    "HW/P10/graph.yaml", "HW/P2/solution.yaml", "HW/policy.yaml",
    "HW/P2/mappings/a.yaml", "HW/P10/verification.md", "HW/P2/mappings/b.json",
    "HW/submissions/solution.yaml", "HW/manifest.yaml"
  ].map(file).concat({ name: "student.pdf", text() { throw Error("unexpected read"); } }));
  assert.deepEqual(entries.map(e => e.label), ["HW/P2", "HW/P10"]);
  assert.deepEqual(entries.map(e => e.references.map(r => r.text)), [
    ["HW/policy.yaml", "HW/P2/mappings/a.yaml", "HW/P2/mappings/b.json"],
    ["HW/policy.yaml", "HW/P10/verification.md"]
  ]);
});

test("loose files keep graph comparison and reject ambiguous references", async () => {
  const files = ["a.yaml", "b.yml"].map(file);
  assert.equal((await readAssignment(files)).length, 2);
  await assert.rejects(readAssignment([...files, file("policy.yaml")]), /folder/);
  await assert.rejects(readAssignment([file("verification.md")]), /Select/);
  const [doc] = await readAssignment(["solution.yaml", "mappings.yaml", "verification.md"].map(file));
  assert.deepEqual(doc.references.map(r => r.kind), ["Mappings", "Verification"]);
});

test("graph review checks inferences first, wraps and ignores path approval", () => {
  const graph = { nodes: [{ id: "n" }], edges: [{ id: "a" }, { id: "b" }] };
  const verification = { nodes: new Map(), edges: new Map(), paths: new Map([["p", true]]) };
  const doc = { report: { graph }, verification };
  assert.equal(reviewProgress(doc).next.id, "a");
  verification.edges.set("a", true);
  assert.equal(reviewProgress(doc, { type: "node", id: "n" }).next.id, "b");
  verification.edges.set("b", true);
  assert.equal(reviewProgress(doc).next.id, "n");
  verification.nodes.set("n", true);
  assert.deepEqual(reviewProgress(doc), { done: 3, total: 3, next: undefined });
});
