import { fakeAi } from './fakeAi.ts'

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Response | Promise<Response>): void
}
/** Without this setting the function is dead, so it could do nothing in the real project. */
const isStaging = Deno.env.get('FAKE_AI') === 'staging'
Deno.serve((request) => (isStaging ? fakeAi(request) : new Response(null, { status: 404 })))
