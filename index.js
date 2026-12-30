/** Host half: the polling controller and authenticated same-origin routes. */
import { PUBLIC_ROUTE_PREFIX, QwenUsageController } from './lib/controller.js'
import { createQwenUsageHandler } from './lib/routes.js'

export const inject = ['credentials']

export function apply(ctx) {
  const controller = new QwenUsageController({ credentials: ctx.credentials })
  ctx.effect(() => {
    void controller.start()
    return () => { controller.dispose() }
  }, 'qwen-usage: polling')

  ctx.inject(['webServer'], webCtx => {
    webCtx.effect(() => webCtx.webServer.register({
      kind: 'prefix',
      path: PUBLIC_ROUTE_PREFIX,
      auth: 'required',
      handler: createQwenUsageHandler(controller),
    }), 'qwen-usage: authenticated routes')
  })
}
