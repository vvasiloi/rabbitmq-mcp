import { mockRabbitHttpRequest, setupClientMock } from '../mocks.js'

await setupClientMock()

const { McpServer } = await import('@modelcontextprotocol/sdk/server/mcp.js')
const { z } = await import('zod')
const allTools = await import('../../../dist/tools/index.js')

// Replicate the registerTools logic from index.ts
function registerTools(server) {
  const tools = Object.values(allTools).flat()
  for (const tool of tools) {
    server.tool(
      tool.name,
      tool.description,
      tool.params instanceof z.ZodObject ? tool.params.shape : (tool.params || {}),
      tool.annotations,
      tool.handler
    )
  }
}

describe('registerTools', () => {
  let server

  beforeEach(() => {
    server = new McpServer(
      { name: 'test', version: '0.0.1' },
      { capabilities: { tools: {} } }
    )
    registerTools(server)
  })

  it('registers all tools without error', () => {
    const toolNames = Object.keys(server._registeredTools)
    expect(toolNames.length).toBeGreaterThan(0)
  })

  describe('tool schemas expose required parameters', () => {
    // Tools that must have specific parameters in their schema
    const toolParamExpectations = [
      { name: 'list-queues-vhost', required: ['vhost'] },
      { name: 'get-queue', required: ['vhost', 'name'] },
      { name: 'delete-queue', required: ['vhost', 'name'] },
      { name: 'purge-queue', required: ['vhost', 'name'] },
      { name: 'get-queue-messages', required: ['vhost', 'name'] },
      { name: 'get-queue-bindings', required: ['vhost', 'name'] },
      { name: 'list-bindings-vhost', required: ['vhost'] },
      { name: 'get-exchange', required: ['vhost', 'name'] },
      { name: 'list-exchanges-vhost', required: ['vhost'] },
      { name: 'get-vhost', required: ['name'] },
    ]

    for (const { name, required } of toolParamExpectations) {
      it(`${name} has required params: ${required.join(', ')}`, () => {
        const tool = server._registeredTools[name]
        expect(tool).toBeDefined()

        // The inputSchema is a ZodObject — convert to JSON schema to inspect
        const schema = tool.inputSchema
        expect(schema).toBeDefined()

        // Verify each required param exists in the zod schema's shape
        const shape = schema.shape || schema._def?.shape?.() || {}
        for (const param of required) {
          expect(shape[param]).toBeDefined()
        }
      })
    }
  })

  describe('zero-param tools have empty schemas', () => {
    const zeroParamTools = ['list-queues', 'list-bindings', 'list-exchanges', 'list-vhosts']

    for (const name of zeroParamTools) {
      it(`${name} has no required params`, () => {
        const tool = server._registeredTools[name]
        expect(tool).toBeDefined()

        const schema = tool.inputSchema
        if (schema) {
          const shape = schema.shape || schema._def?.shape?.() || {}
          expect(Object.keys(shape).length).toBe(0)
        }
      })
    }
  })
})
