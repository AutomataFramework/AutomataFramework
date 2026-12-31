import type { AdapterContext, AssetBrief } from '../contract/contract.ts'

export function loopPrompt(brief: AssetBrief) {
  return brief.request.loop ? brief.prompt + ' Make a seamless loop.' : brief.prompt
}

export async function requestAudio(
  context: AdapterContext,
  url: string,
  init: RequestInit,
  costUsd?: number,
  attempt = 1,
): Promise<Response> {
  context.signal.throwIfAborted()
  const request = new Request(url, { ...init, signal: context.signal })
  if (attempt === 1 && costUsd !== undefined) context.charge(costUsd)
  try {
    return await context.http(request)
  } catch (error) {
    if (attempt >= 3 || !(error instanceof Error) || !/^[^.]+ answered (429|5\d\d)\./.test(error.message)) throw error
    context.signal.throwIfAborted()
    await context.wait(500 * attempt)
    return requestAudio(context, url, init, undefined, attempt + 1)
  }
}
