import type { AdapterContext, AssetInput } from '../contract/contract.ts'

export function imageType(image: AssetInput) {
  const head = Buffer.from(image.bytes.subarray(0, 12)).toString('latin1')
  if (head.startsWith('\x89PNG\r\n\x1a\n')) return 'png'
  if (head.startsWith('\xff\xd8\xff')) return 'jpeg'
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'webp'
  throw Error('Use a PNG, JPEG or WebP image for --input.')
}

// FormData chooses a random boundary, which would change otherwise identical request bytes.
export function multipart(fields: Record<string, string | number>, key: string, images: readonly AssetInput[]) {
  const parts = Object.entries(fields).map(([name, value]) => Buffer.from('name="' + name + '"\r\n\r\n' + value))
  for (const image of images) {
    const type = imageType(image)
    const file = 'name="' + key + '"; filename="input.' + type + '"\r\nContent-Type: image/' + type + '\r\n\r\n'
    parts.push(Buffer.concat([Buffer.from(file), image.bytes]))
  }
  let boundary = '----automata'
  while (parts.some((part) => part.includes(boundary))) boundary += '-'
  const start = Buffer.from('--' + boundary + '\r\nContent-Disposition: form-data; ')
  const end = Buffer.from('--' + boundary + '--\r\n')
  const body = Buffer.concat([...parts.flatMap((part) => [start, part, Buffer.from('\r\n')]), end])
  return new Blob([body], { type: 'multipart/form-data; boundary=' + boundary })
}

export type RequestJson = <Result>(path: string, data?: object) => Promise<Result>

export function transport(context: AdapterContext, base: string, key: string, label: string) {
  const authorization = 'Bearer ' + context.secret(key)
  const deadline = context.now().getTime() + 1_200_000
  let remaining = 240
  function check() {
    context.signal.throwIfAborted()
    if (context.now().getTime() >= deadline || remaining < 0) throw Error(label + ' timed out after 20 minutes.')
  }
  async function sleep() {
    remaining--
    check()
    await context.wait(5_000)
    check()
  }
  async function retry<Result>(read: () => Promise<Result>, attempt = 1): Promise<Result> {
    check()
    try {
      return await read()
    } catch (error) {
      check()
      const prefix = label + ' answered '
      if (attempt >= 3 || !(error instanceof Error) || !error.message.startsWith(prefix)) throw error
      if (!/^(429|5\d\d)\./.test(error.message.slice(prefix.length))) throw error
      await sleep()
      return retry(read, attempt + 1)
    }
  }
  const request: RequestJson = async (path, data) => {
    const headers = new Headers({ authorization })
    if (data && !(data instanceof Blob)) headers.set('content-type', 'application/json')
    const body = data instanceof Blob ? data : JSON.stringify(data)
    const response = await retry(() =>
      context.http(new Request(base + path, { headers, method: data ? 'POST' : 'GET', body })),
    )
    return response.json()
  }
  return { check, sleep, request, download: (url: string) => retry(() => context.download(url)) }
}
