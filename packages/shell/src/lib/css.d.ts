// A CSS file imported with `?inline` is its text, built by Vite (Tailwind included), not a file on the page.
declare module '*.css?inline' {
  const css: string
  export default css
}
