import { Plugin } from "@opencode/plugin/tui";
import {
  BoxRenderable,
  DiffRenderable,
  type Renderable,
  type TextNodeRenderable,
  TextRenderable,
} from "@opentui/core";

function createDiff(context: Plugin.Context, patch: string) {
  return new DiffRenderable(context.renderer, {
    diff: patch,
    view: "unified",
    showLineNumbers: true,
    fg: context.theme.text.base,
    height: Math.max(3, patch.split(/\r?\n/).length),
    width: "100%",
    flexShrink: 0,
  });
}

function readTextNodes(node: TextNodeRenderable): string {
  return node.children.map((child) => typeof child === "string" ? child : readTextNodes(child)).join("");
}

function readText(text: TextRenderable): string {
  // Read Solid's latest text without consuming OpenTUI's pending text update.
  return text.textNode.children.length
    ? readTextNodes(text.textNode)
    : text.content.chunks.map((chunk) => chunk.text).join("");
}

function splitToolOutput(text: string) {
  const lines = text.trimEnd().split(/\r?\n/);
  if (lines.pop() !== "```") return;

  const start = lines.lastIndexOf("```diff");
  if (start < 0) return;

  const patch = lines.slice(start + 1).join("\n");
  if (!/^@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/m.test(patch)) return;

  return { patch, output: lines.slice(0, start).join("\n").trimEnd() };
}

export default Plugin.define({
  id: "opencode-mcp-diff",

  setup(context) {
    const { renderer } = context;
    const mounted = new Map<TextRenderable, { text: string; view: BoxRenderable }>();

    function restore(source: TextRenderable, view: BoxRenderable) {
      if (!view.isDestroyed) view.destroyRecursively();
      if (!source.isDestroyed) source.visible = true;
      mounted.delete(source);
    }

    function visit(node: Renderable, seen: Set<TextRenderable>) {
      if (!node.visible || node.isDestroyed) return;

      const children = node.getChildren();
      const [label, source] = children;
      // OpenCode 2.4.2's GenericTool mounts this two-text row on expansion.
      if (label instanceof TextRenderable && source instanceof TextRenderable && readText(label) === "output: ") {
        seen.add(source);
        const current = mounted.get(source);
        const text = readText(source);
        if (current?.text === text) return;
        if (current) restore(source, current.view);

        const result = splitToolOutput(text);
        if (!result) return;

        const view = new BoxRenderable(renderer, { flexGrow: 1, flexBasis: 0, minWidth: 0 });
        if (result.output) {
          view.add(new TextRenderable(renderer, {
            content: result.output,
            fg: context.theme.text.base,
            wrapMode: "word",
          }));
        }
        view.add(createDiff(context, result.patch));
        node.add(view);
        source.visible = false;
        mounted.set(source, { text, view });
        return;
      }

      for (const child of children) visit(child, seen);
    }

    const renderToolDiffs = async () => {
      const seen = new Set<TextRenderable>();
      visit(renderer.root, seen);
      for (const [source, { view }] of mounted) {
        if (!seen.has(source)) restore(source, view);
      }
    };

    renderer.setFrameCallback(renderToolDiffs);
    renderer.requestRender();
    const unregister = context.markdown.registerCodeBlockRenderer("diff", (block) => createDiff(context, block.text));

    return () => {
      renderer.removeFrameCallback(renderToolDiffs);
      unregister();
      for (const [source, { view }] of mounted) restore(source, view);
    };
  },
});
