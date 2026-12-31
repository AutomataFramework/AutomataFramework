export const assetByteLimit = 512 * 1024 * 1024

export async function readAsset(response: Response) {
  const chunks: Uint8Array[] = []
  let size = 0
  if (Number(response.headers.get('content-length')) > assetByteLimit) throw Error('Download exceeds 512 MB.')
  if (response.body)
    for await (const chunk of response.body) {
      size += chunk.length
      if (size > assetByteLimit) throw Error('Download exceeds 512 MB.')
      chunks.push(chunk)
    }
  return Buffer.concat(chunks)
}
