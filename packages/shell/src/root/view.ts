import type { Screen as ScreenFile } from '../formats/screen-schemas.ts'

export function screenClasses(layout: ScreenFile['layout']) {
  return [
    'view absolute inset-0 pb-(--popups)',
    layout === 'splash'
      ? 'splashing block pointer-events-auto'
      : layout === 'panel'
        ? 'panel flex justify-center items-start pointer-events-none @min-[600px]:pt-7'
        : 'flex justify-center items-end pointer-events-auto @min-[600px]:items-center',
  ].join(' ')
}
