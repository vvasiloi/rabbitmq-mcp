#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"

import { registerTools } from "./register-tools.js"

async function main() {
  const server = new McpServer(
    {
      name: "rabbitmq-mcp",
      version: "0.2.0"
    },
    {
      capabilities: {
        logging: {},
        tools: {}
      }
    }
  )

  registerTools(server)

  const transport = new StdioServerTransport()
  await server.connect(transport)
}

main().catch((error) => {
  console.error("Fatal error in main():", error)
  process.exit(1)
})
