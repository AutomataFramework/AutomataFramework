import originals from '@automataframework/shell/messages/en.json' with { type: 'json' }
import translations from '@automataframework/shell/messages/es.json' with { type: 'json' }

const english: Record<string, string> = originals
const englishKeys = Object.keys(english).filter((key) => key !== '$schema')

export function packFromValues(pack: readonly string[] | Record<string, string>): Record<string, string> {
  if (!Array.isArray(pack)) {
    if (!('$schema' in pack)) return pack as Record<string, string>
    const { $schema: _, ...messages } = pack
    return messages
  }
  if (pack.length !== englishKeys.length)
    throw Error(`Expected ${englishKeys.length} messages, received ${pack.length}`)
  return Object.fromEntries(englishKeys.map((key, index) => [key, pack[index]]))
}

const spanish = packFromValues(translations)

// The built-in packs use only {name} substitutions. Share one formatter instead of shipping a locale selector per word.
function message(original: string, translated = original) {
  return (inputs: Record<string, unknown>, { locale }: { locale: string }) => {
    const text = locale === 'es' ? translated : original
    if (!text.includes('{')) return text
    return text.replace(/\{(\w+)\}/g, (_, key: string) => String(inputs[key]))
  }
}

export const shellMessages = Object.fromEntries(
  englishKeys.map((name) => [name, message(english[name]!, spanish[name])]),
)
