export type ModelingTool = 'select' | 'node' | 'member' | 'support' | 'load'

export type SelectedObject =
  | { type: 'node'; id: number }
  | { type: 'element'; id: number }
  | null

export type AnalysisStatus = 'idle' | 'valid' | 'stale'

export interface DefaultMemberProperties {
  E: number
  A: number
  I: number
}
