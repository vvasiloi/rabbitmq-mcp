import { mockRabbitHttpRequest, setupClientMock } from '../mocks.js'

await setupClientMock()

const { McpServer } = await import('@modelcontextprotocol/sdk/server/mcp.js')
const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
const { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js')
const { registerTools } = await import('../../../dist/register-tools.js')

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

  it('every registered tool has a function callback', () => {
    // Parameterless tools used to register their annotations object in the
    // callback slot (SDK overload sniffing can't tell {} from annotations),
    // so invoking them threw "cb is not a function".
    for (const [name, tool] of Object.entries(server._registeredTools)) {
      expect({ name, cb: typeof tool.callback }).toEqual({ name, cb: 'function' })
    }
  })

  it('every tool keeps its annotations', () => {
    const sourceTools = Object.values(server._registeredTools)
    expect(sourceTools.length).toBeGreaterThan(0)
    // Spot-check a parameterless tool (the previously broken class) and a
    // parameterized one.
    expect(server._registeredTools['list-vhosts'].annotations?.title).toBe('List Vhosts')
    expect(server._registeredTools['get-queue'].annotations?.title).toBe('Get Queue Details')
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

  describe('invocation through a connected client', () => {
    it('list-vhosts (parameterless) returns the handler result', async () => {
      mockRabbitHttpRequest.mockResolvedValueOnce([{ name: '/' }])

      const client = new Client({ name: 'test-client', version: '0.0.1' })
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
      await Promise.all([
        client.connect(clientTransport),
        server.connect(serverTransport),
      ])

      const result = await client.callTool({ name: 'list-vhosts', arguments: {} })

      expect(result.isError).toBeFalsy()
      expect(result.content[0].text).toContain('"name": "/"')
      await client.close()
    })
  })
})
