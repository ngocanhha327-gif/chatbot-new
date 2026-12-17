import { defineConfig, loadEnv } from 'vite'
import chat from './netlify/functions/chat.mjs'

function installChat(server) {
  const env = loadEnv(server.config.mode, server.config.root, 'OPENAI_')
  server.middlewares.use('/.netlify/functions/chat', async (req, res, next) => {
    try {
      if (req.method !== 'POST') return res.writeHead(405).end()
      if (!req.headers['content-type']?.startsWith('application/json')) return res.writeHead(415).end()
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 65536) return res.writeHead(413).end()
        chunks.push(chunk)
      }
      const response = await chat(new Request('http://localhost/.netlify/functions/chat', {
        method: 'POST', body: Buffer.concat(chunks)
      }), undefined, env)
      res.writeHead(response.status, {'Content-Type': 'application/json'})
      res.end(await response.text())
    } catch (error) {
      next(error)
    }
  })
}

export default defineConfig({
  plugins: [{ name: 'local-teacher', configureServer: installChat, configurePreviewServer: installChat }]
})
