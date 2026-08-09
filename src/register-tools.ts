import { z } from "zod"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"

import * as allTools from "./tools/index.js"

export function registerTools(server: McpServer) {
  const tools = Object.values(allTools).flat()
  for (const tool of tools) {
    const shape: z.ZodRawShape =
      tool.params instanceof z.ZodObject ? tool.params.shape : (tool.params || {})
    const hasParams = Object.keys(shape).length > 0
    const annotations =
      tool.annotations && Object.keys(tool.annotations).length > 0 ? tool.annotations : undefined

    // The SDK resolves tool() overloads by sniffing argument shapes at runtime
    // and cannot tell an empty params shape from an annotations object
    // (isZodRawShape({}) is false), so only non-empty objects may be passed
    // positionally.
    if (hasParams && annotations) {
      server.tool(tool.name, tool.description, shape, annotations, tool.handler)
    } else if (hasParams) {
      server.tool(tool.name, tool.description, shape, tool.handler)
    } else if (annotations) {
      server.tool(tool.name, tool.description, annotations, tool.handler)
    } else {
      server.tool(tool.name, tool.description, tool.handler)
    }
  }
}
