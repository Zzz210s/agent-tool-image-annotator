# NOTICE

This project includes modified code from **image-annotator-mcp**:

- Repository: https://github.com/vapvarun/image-annotator-mcp
- Version: v1.2.0
- Commit: 4571fbf413dfa182fa7fca1f0db284e6fab3a22e
- Copyright: Copyright (c) 2024 Varun Dubey
- License: MIT (see `LICENSE`)

Modifications:

- Redistributed only the standalone CLI rendering engine (`annotate.js`).
- Removed the MCP server (`server.js`) and `@modelcontextprotocol/sdk` dependency.
- Added `estimateTextWidth()` and used it in `createCallout()` / `createLabel()` to support CJK/full-width text.
- Added the `annotate-shot` CLI wrapper (`bin/annotate-shot.js`, `bin/annotate-shot.cmd`) with JSON spec support and additional options.

All original MIT license terms and copyright notices remain in effect.
