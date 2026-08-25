export type ResultViewMode = 'structure' | 'deformation' | 'axial' | 'shear' | 'moment'

const modes: Array<{ value: ResultViewMode; label: string; symbol: string }> = [
  { value: 'structure', label: '结构', symbol: 'S' },
  { value: 'deformation', label: '变形', symbol: 'δ' },
  { value: 'axial', label: '轴力', symbol: 'N' },
  { value: 'shear', label: '剪力', symbol: 'V' },
  { value: 'moment', label: '弯矩', symbol: 'M' },
]

export function ResultModeSelector({ value, onChange }: { value: ResultViewMode; onChange: (mode: ResultViewMode) => void }) {
  return (
    <div className="result-mode-selector" role="tablist" aria-label="结果显示模式">
      {modes.map((mode) => (
        <button
          type="button"
          role="tab"
          aria-selected={value === mode.value}
          className={value === mode.value ? 'active' : ''}
          key={mode.value}
          onClick={() => onChange(mode.value)}
        >
          <b>{mode.symbol}</b><span>{mode.label}</span>
        </button>
      ))}
    </div>
  )
}
