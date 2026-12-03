import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

const messages = `${import.meta.dir}/../../../messages`
const read = (language: string): Record<string, string> =>
  JSON.parse(readFileSync(`${messages}/${language}.json`, 'utf8')) as Record<string, string>

/** The controls banner's words, exactly as the spec's "Words" table has them: name, English, Spanish. */
const words: [string, string, string][] = [
  ['deviceTouch', 'Touch', 'Táctil'],
  ['devicePad', 'Gamepad', 'Mando'],
  ['deviceDesk', 'Keyboard and mouse', 'Teclado y ratón'],
  ['deviceInUse', 'in use', 'en uso'],
  ['previousControls', 'Previous', 'Anterior'],
  ['nextControls', 'Next', 'Siguiente'],
  ['hintScreenButtons', 'Use the buttons on the screen', 'Usa los botones de la pantalla'],
  ['hintTapAButton', 'Tap a button', 'Toca un botón'],
  ['tapAnywhere', 'Tap anywhere', 'Toca donde quieras'],
  ['tapItAgain', 'Tap it again', 'Tócalo otra vez'],
  ['hintMove', 'Move', 'Mover'],
  ['hintChoose', 'Choose', 'Elegir'],
  ['hintBack', 'Back', 'Atrás'],
  ['hintChange', 'Change', 'Cambiar'],
  ['hintPause', 'Pause', 'Pausa'],
  ['hintSkip', 'Skip', 'Saltar'],
  ['hintKeepKey', 'Leave it as it was', 'Dejarlo como estaba'],
  ['hintOr', 'or', 'o'],
  ['anyKey', 'Any key', 'Cualquier tecla'],
  ['anyButton', 'Any button', 'Cualquier botón'],
  ['padA', 'A button', 'Botón A'],
  ['padB', 'B button', 'Botón B'],
  ['padX', 'X button', 'Botón X'],
  ['padY', 'Y button', 'Botón Y'],
  ['padLeftBumper', 'Left bumper', 'Botón superior izquierdo'],
  ['padRightBumper', 'Right bumper', 'Botón superior derecho'],
  ['padLeftTrigger', 'Left trigger', 'Gatillo izquierdo'],
  ['padRightTrigger', 'Right trigger', 'Gatillo derecho'],
  ['padStart', 'Start', 'Start'],
  ['padLeftStick', 'Left stick', 'Palanca izquierda'],
  ['padRightStick', 'Right stick', 'Palanca derecha'],
  ['padLeftStickPress', 'Press the left stick', 'Pulsa la palanca izquierda'],
  ['padRightStickPress', 'Press the right stick', 'Pulsa la palanca derecha'],
  ['padDpad', 'D-pad', 'Cruceta'],
  ['padDpadUp', 'D-pad up', 'Cruceta arriba'],
  ['padDpadDown', 'D-pad down', 'Cruceta abajo'],
  ['padDpadLeft', 'D-pad left', 'Cruceta izquierda'],
  ['padDpadRight', 'D-pad right', 'Cruceta derecha'],
]

test('every word of the controls banner is in English and Spanish, exactly as written', () => {
  const english = read('en')
  const spanish = read('es')
  for (const [name, inEnglish, inSpanish] of words) {
    expect([name, english[name]]).toEqual([name, inEnglish])
    expect([name, spanish[name]]).toEqual([name, inSpanish])
  }
})
