import { Plugin } from "@opencode/plugin";

type Config = Record<string, unknown>;

type MCPResult = {
  content?: Array<{
    type: string;
    text?: string;
    [key: string]: unknown;
  }>;
  structuredContent?: unknown;
  output?: unknown;
  data?: unknown;
  [key: string]: unknown;
};

function effectiveToolID(configured: string): string {
  const separator = configured.lastIndexOf(".");
  if (separator < 1) return configured;

  const namespace = configured
    .slice(0, separator)
    .replace(/\./g, "_");

  const name = configured
    .slice(separator + 1)
    .replace(/[^a-zA-Z0-9_-]/g, "_");

  return `${namespace}_${name}`;
}

function getPath(value: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((current, key) => {
    if (current === null || typeof current !== "object") {
      return undefined;
    }

    return (current as Record<string, unknown>)[key];
  }, value);
}

function parseJSON(value: unknown): unknown {
  if (typeof value !== "string") return undefined;

  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function extractField(
  result: MCPResult,
  path: string,
): string | undefined {
  const parsedContent = result.content
    ?.filter((part) => part.type === "text")
    .map((part) => parseJSON(part.text))
    .filter((value) => value !== undefined);

  const candidates = [
    result.structuredContent,
    parseJSON(result.output),
    result.output,
    result.data,
    ...(parsedContent ?? []),
    result,
  ];

  for (const candidate of candidates) {
    const value = getPath(candidate, path);

    if (typeof value === "string") return value;

    if (
      value !== null &&
      typeof value === "object" &&
      typeof (value as { patch?: unknown }).patch === "string"
    ) {
      return (value as { patch: string }).patch;
    }
  }

  return undefined;
}

export default Plugin.define({
  id: "opencode-unified-diff-viewer",

  async setup(ctx) {
    const config = ctx.options as Config;

    const renderers = new Map(
      Object.entries(config)
        .filter(
          (entry): entry is [string, string] =>
            typeof entry[1] === "string" && entry[1].length > 0,
        )
        .map(([tool, field]) => [effectiveToolID(tool), field]),
    );

    await ctx.tool.hook("execute.after", (event) => {
      if (event.status !== "completed") return;

      const field = renderers.get(event.tool);
      if (!field) return;

      const result = event.result as unknown as MCPResult;
      const patch = extractField(result, field);

      if (!patch) return;

      const content = result.content ?? [];

      content.push({
        type: "text",
        text: `\n\n\`\`\`diff\n${patch.trimEnd()}\n\`\`\``,
      });

      result.content = content;
    });
  },
});