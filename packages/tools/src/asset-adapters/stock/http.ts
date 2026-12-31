import type { AdapterContext } from '../contract/contract.ts'

export const limit = 512 * 1024 * 1024

export async function retry<Value>(context: AdapterContext, call: () => Promise<Value>, attempt = 1): Promise<Value> {
  context.signal.throwIfAborted()
  try {
    return await call()
  } catch (error) {
    if (
      attempt === 3 ||
      !(error instanceof Error) ||
      !/^(?:Poly Haven|ambientCG) answered (429|5\d\d)\./.test(error.message)
    )
      throw error
    context.signal.throwIfAborted()
    await context.wait(500)
    return retry(context, call, attempt + 1)
  }
}

export async function intermediate(response: Response) {
  const chunks: Uint8Array[] = []
  let size = 0
  if (Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel()
    throw Error('Download exceeds 512 MB.')
  }
  if (response.body)
    for await (const chunk of response.body) {
      size += chunk.length
      if (size > limit) throw Error('Download exceeds 512 MB.')
      chunks.push(chunk)
    }
  return Buffer.concat(chunks)
}
