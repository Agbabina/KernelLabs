const finders = {
  todos: (page) =>
    page.blocks.filter((b) => b.type === "todo" && b.text?.trim()),
  arxivLinks: (page) =>
    page.blocks.flatMap((b) =>
      [...(b.text ?? "").matchAll(/arxiv\.org\/abs\/(\d{4}\.\d{4,5})/g)]
        .map((m) => m[1])),
};

const actions = {
  addTask: (block, page, store) =>
    store.upsertTask({
      id: `${page.id}:${block.id}`,
      title: block.text,
      subject: page.title,
      status: block.checked ? "Done" : "To do",
    }),
};

export const pipelines = [
  { trigger: "page.saved", find: "todos", run: "addTask" },
];

export async function runPipelines(event, page, store) {
  for (const p of pipelines.filter((p) => p.trigger === event)) {
    for (const item of finders[p.find](page)) {
      try { await actions[p.run](item, page, store); }
      catch (err) { console.error(p.run, err); }
    }
  }
}