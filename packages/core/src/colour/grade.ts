/** Describes an adjustable colour grading control. */
export type GradeControl =
  | 'exposure'
  | 'brilliance'
  | 'contrast'
  | 'highlights'
  | 'shadows'
  | 'whites'
  | 'blacks'
  | 'temperature'
  | 'tint'
  | 'vibrance'
  | 'saturation'
  | 'lift'
  | 'gamma'
  | 'gain'
  | 'vignette'
  | 'grain'
  | 'sharpness'
/** Configures colour correction and tone mapping. */
export type GradeSettings = Readonly<Partial<Record<GradeControl, number>>> & { readonly deband?: boolean }
