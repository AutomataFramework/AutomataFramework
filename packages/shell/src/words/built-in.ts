import english from '@automataframework/shell/messages/en.json' with { type: 'json' }
import translations from '@automataframework/shell/messages/es.json' with { type: 'json' }

const spanish: Record<string, string> = translations

// The built-in packs use only {name} substitutions. Share one formatter instead of shipping a locale selector per word.
function message(original: string, translated = original) {
  return (inputs: Record<string, unknown>, { locale }: { locale: string }) => {
    const text = locale === 'es' ? translated : original
    if (!text.includes('{')) return text
    return text.replace(/\{(\w+)\}/g, (_, key: string) => String(inputs[key]))
  }
}

export const shellMessages = Object.fromEntries(
  Object.entries(english)
    .filter(([name]) => name !== '$schema')
    .map(([name, text]) => [name, message(text, spanish[name])]),
)
