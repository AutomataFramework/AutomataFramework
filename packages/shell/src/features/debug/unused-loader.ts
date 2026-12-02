/**
 * Stands in for the debug library's FreeType and extension loaders, which the debug window never asks for. One of their
 * names is misspelt in the library (0.14.0), so a bundler cannot find it; standing in for all three also keeps three
 * unused megabytes out of every build.
 */
export default (): never => {
  throw new Error('The debug window uses only the plain loader.')
}
