# OpenCode Unified Diff Viewer

OpenCode displays MCP tool results as plain text. When a tool returns a patch inside JSON, this plugin renders it as a unified diff with line numbers inside the expanded tool call.

![Expanded jupyter-notebook-mcp_edit_cell call showing the unified diff for a cell in test_notebook.ipynb](docs/notebook-cell-diff.png)

## Install from GitHub

Requires **OpenCode 2.4.2 or newer**. Add the entry below to the `plugins` array in `~/.config/opencode/opencode.json`. Use `opencode debug paths` to find the config directory if yours differs. OpenCode installs the GitHub package when it loads the configuration. [OpenCode plugin configuration](https://opencode.ai/docs/plugins/#configure)

```json
{
  "plugins": [
    {
      "package": "github:voodookid6/opencode-unified-diff-viewer#main",
      "options": {
        "jupyter-notebook-mcp.edit_cell": "diff"
      }
    }
  ]
}
```

If you already have a `file:` entry for a local checkout, replace its `package` value with the GitHub reference above. Keep the existing `options` object.

## Configure tools

The example maps the `edit_cell` tool from the `jupyter-notebook-mcp` server to the `diff` field in its response. Use the server name from your OpenCode MCP configuration if you registered it under a different name. Add one `options` entry per tool.

| Setting | Example | Meaning |
| --- | --- | --- |
| Tool key | `jupyter-notebook-mcp.edit_cell` | Use `<server>.<tool>` or OpenCode's tool ID, such as `jupyter-notebook-mcp_edit_cell`. |
| Patch field | `diff` | A field containing unified diff text. Use a dot-separated path such as `changes.diff` for a nested field. The selected field can also be an object with a string `patch` property. |

## Use it

Reopen OpenCode after saving the configuration. Run a configured tool, such as a notebook cell edit, then click the completed tool call to expand it. The unified diff appears beneath the result in the expanded output.
