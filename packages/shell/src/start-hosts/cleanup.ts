import { unmount } from 'svelte'

type LoadingScreen = {
  loading: { finish(): void }
  loadingScreen: Parameters<typeof unmount>[0]
  holder: Pick<HTMLElement, 'remove'>
}

export function stopLoading({ loading, loadingScreen, holder }: LoadingScreen) {
  loading.finish()
  unmount(loadingScreen)
  holder.remove()
}
