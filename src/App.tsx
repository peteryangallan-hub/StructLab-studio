import { useEffect, useState } from 'react'
import { ElementTable } from './components/ElementTable'
import { ElementResultPanel } from './components/ElementResultPanel'
import { NodalLoadTable, UniformLoadTable } from './components/LoadTable'
import { ModelingToolbar } from './components/ModelingToolbar'
import { NodeActionDialog, type NodeActionDialogState } from './components/NodeActionDialog'
import { NodeTable } from './components/NodeTable'
import { PropertiesPanel } from './components/PropertiesPanel'
import { ResultsPanel } from './components/ResultsPanel'
import { ResultModeSelector, type ResultViewMode } from './components/ResultModeSelector'
import { StructureCanvas } from './components/StructureCanvas'
import { SupportTable } from './components/SupportTable'
import { cantileverExample } from './examples/cantilever'
import { portalFrameExample } from './examples/portalFrame'
import { releasedSimplySupportedBeamExample } from './examples/releasedSimplySupportedBeam'
import { simplySupportedBeamExample } from './examples/simplySupportedBeam'
import { solveFrame } from './fem/solver'
import type { AnalysisResult, FrameModel, SupportType } from './fem/types'
import {
  addMember,
  addNode,
  createEmptyModel,
  deleteElementCascade,
  deleteNodeCascade,
  markAnalysisAfterModelEdit,
  removeNodeSupport,
  setElementUniformLoad,
  setElementMomentReleases,
  setNodeLoad,
  setNodeSupport,
  updateElementProperties,
  updateNodeCoordinates,
} from './modeling/modelOperations'
import type { AnalysisStatus, DefaultMemberProperties, ModelingTool, SelectedObject } from './modeling/types'
import { DEFAULT_VIEW_BOUNDS, expandBoundsToInclude, fitModelBounds, type ModelPoint } from './utils/coordinates'

type InputTab = 'geometry' | 'supports' | 'loads'

const cloneModel = (model: FrameModel): FrameModel => structuredClone(model)
const INITIAL_DEFAULTS: DefaultMemberProperties = { E: 206e9, A: 0.02, I: 8e-5 }

function validateModel(model: FrameModel) {
  if (model.nodes.length < 2) throw new Error('请至少创建 2 个节点。')
  if (model.elements.length < 1) throw new Error('请至少创建 1 根杆件。')
  if (model.supports.length < 1) throw new Error('结构尚未设置支座。请使用 Support 工具约束至少一个节点。')
  const connectedNodes = new Set(model.elements.flatMap((element) => [element.startNode, element.endNode]))
  const isolated = model.nodes.filter((node) => !connectedNodes.has(node.id))
  if (isolated.length > 0) throw new Error(`节点 ${isolated.map((node) => node.id).join('、')} 未连接任何杆件，请连接或删除后再计算。`)
}

export default function App() {
  const [model, setModel] = useState<FrameModel>(() => cloneModel(portalFrameExample))
  const [activeExample, setActiveExample] = useState('portal')
  const [activeTab, setActiveTab] = useState<InputTab>('geometry')
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [analysisStatus, setAnalysisStatus] = useState<AnalysisStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [deformationScale, setDeformationScale] = useState<'auto' | number>('auto')
  const [resultMode, setResultMode] = useState<ResultViewMode>('structure')
  const [diagramScale, setDiagramScale] = useState<'auto' | number>('auto')
  const [modelingTool, setModelingTool] = useState<ModelingTool>('select')
  const [selectedObject, setSelectedObject] = useState<SelectedObject>(null)
  const [memberStartNodeId, setMemberStartNodeId] = useState<number | null>(null)
  const [nodeActionDialog, setNodeActionDialog] = useState<NodeActionDialogState>(null)
  const [defaults, setDefaults] = useState<DefaultMemberProperties>(INITIAL_DEFAULTS)
  const [gridSize, setGridSize] = useState(1)
  const [snapEnabled, setSnapEnabled] = useState(true)
  const [viewBounds, setViewBounds] = useState(() => fitModelBounds(portalFrameExample.nodes))

  const selectedElementId = selectedObject?.type === 'element' ? selectedObject.id : null

  const commitModel = (nextModel: FrameModel, selection: SelectedObject = selectedObject) => {
    setModel(nextModel)
    setViewBounds((current) => expandBoundsToInclude(current, nextModel.nodes))
    setAnalysisStatus((current) => markAnalysisAfterModelEdit(current))
    setResult(null)
    setResultMode('structure')
    setError(null)
    setNotice(null)
    setSelectedObject(selection)
  }

  const updateModel = (patch: Partial<FrameModel>) => commitModel({ ...model, ...patch }, null)

  const loadExample = (example: FrameModel, exampleId: string) => {
    const next = cloneModel(example)
    setModel(next)
    setResult(null)
    setAnalysisStatus('idle')
    setError(null)
    setNotice(null)
    setDeformationScale('auto')
    setDiagramScale('auto')
    setResultMode('structure')
    setModelingTool('select')
    setSelectedObject(null)
    setMemberStartNodeId(null)
    setNodeActionDialog(null)
    setViewBounds(fitModelBounds(next.nodes))
    setActiveExample(exampleId)
  }

  const selectTool = (tool: ModelingTool) => {
    setModelingTool(tool)
    setMemberStartNodeId(null)
    setNodeActionDialog(null)
    setNotice(null)
    setResultMode('structure')
  }

  const handleCreateNode = (point: ModelPoint) => {
    const created = addNode(model, point)
    if (!created.created) {
      setSelectedObject({ type: 'node', id: created.node.id })
      setNotice(`该位置已有节点 N${created.node.id}，已为你选中。`)
      return
    }
    commitModel(created.model, { type: 'node', id: created.node.id })
  }

  const handleNodeInteract = (nodeId: number) => {
    if (modelingTool === 'node') {
      setSelectedObject({ type: 'node', id: nodeId })
      setNotice(`该位置已有节点 N${nodeId}，已为你选中。`)
      return
    }
    if (modelingTool === 'member') {
      if (memberStartNodeId === null) {
        setMemberStartNodeId(nodeId)
        setSelectedObject({ type: 'node', id: nodeId })
        setNotice(null)
        return
      }
      try {
        const created = addMember(model, memberStartNodeId, nodeId, defaults)
        commitModel(created.model, { type: 'element', id: created.element.id })
        setMemberStartNodeId(null)
      } catch (caught) {
        setNotice(caught instanceof Error ? caught.message : '无法创建杆件。')
      }
      return
    }
    setSelectedObject({ type: 'node', id: nodeId })
    setNotice(null)
    if (modelingTool === 'support' || modelingTool === 'load') setNodeActionDialog({ type: modelingTool, nodeId })
  }

  const handleElementInteract = (elementId: number) => {
    setSelectedObject({ type: 'element', id: elementId })
    setNotice(null)
  }

  const applyEdit = (edit: () => FrameModel, selection: SelectedObject = selectedObject) => {
    try {
      commitModel(edit(), selection)
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : '模型修改失败。')
    }
  }

  const handleDeleteSelected = () => {
    if (!selectedObject) return
    if (selectedObject.type === 'node') {
      const connected = model.elements.filter((element) => element.startNode === selectedObject.id || element.endNode === selectedObject.id).length
      const message = connected > 0
        ? `删除节点 N${selectedObject.id} 将同时删除 ${connected} 根相连杆件及其荷载。确定继续吗？`
        : `确定删除节点 N${selectedObject.id} 及其支座和荷载吗？`
      if (!window.confirm(message)) return
      commitModel(deleteNodeCascade(model, selectedObject.id), null)
    } else {
      if (!window.confirm(`确定删除杆件 E${selectedObject.id} 及其均布荷载吗？`)) return
      commitModel(deleteElementCascade(model, selectedObject.id), null)
    }
  }

  const clearModel = () => {
    if (!window.confirm('清空全部节点、杆件、支座和荷载？此操作不可撤销。')) return
    commitModel(createEmptyModel(), null)
    setViewBounds({ ...DEFAULT_VIEW_BOUNDS })
    setMemberStartNodeId(null)
    setNodeActionDialog(null)
  }

  const calculate = () => {
    try {
      validateModel(model)
      const nextResult = solveFrame(model)
      setResult(nextResult)
      setAnalysisStatus('valid')
      setError(null)
      setNotice(null)
      setResultMode('deformation')
      setModelingTool('select')
      setMemberStartNodeId(null)
      setNodeActionDialog(null)
      setSelectedObject(model.elements[0] ? { type: 'element', id: model.elements[0].id } : null)
    } catch (caught) {
      setResult(null)
      setError(caught instanceof Error ? caught.message : '计算失败：请检查输入数据。')
    }
  }

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setModelingTool('select')
      setMemberStartNodeId(null)
      setNodeActionDialog(null)
      setNotice(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-mark" aria-hidden="true"><span>S</span><span>L</span></div>
        <div className="brand-copy"><strong>StructLab</strong><span>2D Frame Analysis Studio</span></div>
        <div className="method-badge"><i /> 在线结构建模 · 线弹性分析</div>
        <div className="version">V0.4</div>
      </header>

      <main>
        <section className="intro-row">
          <div><span className="eyebrow">INTERACTIVE STRUCTURAL ANALYSIS</span><h1>建立结构，<em>看见响应。</em></h1></div>
          <p>从模型到内力图，在同一张互动画布上完成。</p>
        </section>

        <nav className="workflow-strip" aria-label="分析工作流">
          <span className="active"><b>1</b>选择案例</span><i /><span className="active"><b>2</b>建立模型</span><i /><span><b>3</b>施加约束与荷载</span><i /><span><b>4</b>运行分析</span><i /><span><b>5</b>查看结果</span>
        </nav>

        <section className="example-bar" aria-label="内置验证示例">
          <div className="example-label"><span>案例库</span><small>选择一个结构开始探索</small></div>
          <button className={activeExample === 'cantilever' ? 'active' : ''} type="button" onClick={() => loadExample(cantileverExample, 'cantilever')}><b>01</b><span>悬臂梁<small>端点集中力</small></span></button>
          <button className={activeExample === 'simply' ? 'active' : ''} type="button" onClick={() => loadExample(simplySupportedBeamExample, 'simply')}><b>02</b><span>简支梁<small>跨中集中力</small></span></button>
          <button className={activeExample === 'portal' ? 'active' : ''} type="button" onClick={() => loadExample(portalFrameExample, 'portal')}><b>03</b><span>门式刚架<small>水平力 + 均布荷载</small></span></button>
          <button className={activeExample === 'released' ? 'active' : ''} type="button" onClick={() => loadExample(releasedSimplySupportedBeamExample, 'released')}><b>04</b><span>杆端铰简支梁<small>Mi = Mj = 0 · 均布荷载</small></span></button>
        </section>

        <ModelingToolbar tool={modelingTool} memberStartNodeId={memberStartNodeId} onToolChange={selectTool} onFitView={() => setViewBounds(fitModelBounds(model.nodes))} onClearModel={clearModel} />
        {notice && <div className="model-notice" role="status"><span>i</span>{notice}</div>}

        <div className="workspace-grid modeling-workspace-grid">
          <aside className="input-panel">
            <div className="panel-heading"><div><span className="step-number">01</span><div><h2>当前模型</h2><p>节点、杆件与荷载</p></div></div><span className="unit-chip">SI</span></div>
            <div className="input-tabs" role="tablist">
              <button className={activeTab === 'geometry' ? 'active' : ''} onClick={() => setActiveTab('geometry')} role="tab">节点 / 杆件</button>
              <button className={activeTab === 'supports' ? 'active' : ''} onClick={() => setActiveTab('supports')} role="tab">支座</button>
              <button className={activeTab === 'loads' ? 'active' : ''} onClick={() => setActiveTab('loads')} role="tab">荷载</button>
            </div>
            <div className="input-content">
              {activeTab === 'geometry' && <><NodeTable rows={model.nodes} onChange={(nodes) => updateModel({ nodes })} /><ElementTable rows={model.elements} onChange={(elements) => updateModel({ elements })} /></>}
              {activeTab === 'supports' && <SupportTable rows={model.supports} onChange={(supports) => updateModel({ supports })} />}
              {activeTab === 'loads' && <><NodalLoadTable rows={model.nodalLoads} onChange={(nodalLoads) => updateModel({ nodalLoads })} /><UniformLoadTable rows={model.uniformLoads} onChange={(uniformLoads) => updateModel({ uniformLoads })} /></>}
            </div>
          </aside>

          <section className="visual-panel">
            <div className="panel-heading panel-heading--visual">
              <div><span className="step-number">02</span><div><h2>结构互动区</h2><p>选择、编辑并观察结构</p></div></div>
              {result && resultMode === 'deformation' && <label className="scale-control">变形倍率<select value={deformationScale} onChange={(event) => setDeformationScale(event.target.value === 'auto' ? 'auto' : Number(event.target.value))}><option value="auto">自动</option><option value="1">×1</option><option value="10">×10</option><option value="50">×50</option><option value="100">×100</option></select></label>}
              {result && (resultMode === 'axial' || resultMode === 'shear' || resultMode === 'moment') && <label className="scale-control">图形比例<select value={diagramScale} onChange={(event) => setDiagramScale(event.target.value === 'auto' ? 'auto' : Number(event.target.value))}><option value="auto">自动</option><option value="0.5">×0.5</option><option value="1">×1</option><option value="2">×2</option><option value="5">×5</option></select></label>}
            </div>
            {result && <ResultModeSelector value={resultMode} onChange={setResultMode} />}
            <div className="canvas-wrap">
              <StructureCanvas model={model} result={result} deformationScale={deformationScale} mode={result ? resultMode : 'structure'} diagramScale={diagramScale} viewBounds={viewBounds} gridSize={gridSize} snapEnabled={snapEnabled} modelingTool={modelingTool} selectedObject={selectedObject} memberStartNodeId={memberStartNodeId} onCreateNode={handleCreateNode} onNodeInteract={handleNodeInteract} onElementInteract={handleElementInteract} onDuplicateNode={(nodeId) => { setSelectedObject({ type: 'node', id: nodeId }); setNotice(`该位置已有节点 N${nodeId}，已为你选中。`) }} />
              <NodeActionDialog state={nodeActionDialog} model={model} onClose={() => setNodeActionDialog(null)} onApplySupport={(nodeId, type) => { commitModel(setNodeSupport(model, nodeId, type), { type: 'node', id: nodeId }); setNodeActionDialog(null); setModelingTool('select') }} onApplyLoad={(nodeId, fx, fy, moment) => { commitModel(setNodeLoad(model, nodeId, { fx, fy, moment }), { type: 'node', id: nodeId }); setNodeActionDialog(null); setModelingTool('select') }} />
            </div>
            <div className="visual-footer"><div><span className="legend-dot node-dot" />节点 <span className="legend-line" />杆件 <span className="legend-arrow">↓</span>荷载</div><span>全局 X → · 全局 Y ↑　/　局部 x：i → j</span></div>
          </section>

          <PropertiesPanel model={model} result={result} selected={selectedObject} defaults={defaults} gridSize={gridSize} snapEnabled={snapEnabled} onDefaultsChange={setDefaults} onGridSizeChange={setGridSize} onSnapChange={setSnapEnabled} onUpdateNode={(nodeId, x, y) => applyEdit(() => updateNodeCoordinates(model, nodeId, { x, y }), { type: 'node', id: nodeId })} onUpdateElement={(elementId, values, q) => applyEdit(() => setElementUniformLoad(updateElementProperties(model, elementId, values), elementId, q), { type: 'element', id: elementId })} onSetElementReleases={(elementId, start, end) => applyEdit(() => setElementMomentReleases(model, elementId, start, end), { type: 'element', id: elementId })} onSetSupport={(nodeId, type: SupportType) => applyEdit(() => setNodeSupport(model, nodeId, type), { type: 'node', id: nodeId })} onRemoveSupport={(nodeId) => applyEdit(() => removeNodeSupport(model, nodeId), { type: 'node', id: nodeId })} onSetLoad={(nodeId, fx, fy, moment) => applyEdit(() => setNodeLoad(model, nodeId, { fx, fy, moment }), { type: 'node', id: nodeId })} onDeleteSelected={handleDeleteSelected} />
        </div>

        {analysisStatus === 'stale' && <div className="stale-banner" role="status"><span>↻</span><div><strong>模型已修改，旧分析结果已失效</strong><p>请重新计算以查看与当前模型一致的变形和内力图。</p></div></div>}
        {error && <div className="error-banner" role="alert"><span>!</span><div><strong>无法完成计算</strong><p>{error}</p></div></div>}

        <div className="calculate-row"><div><span className="step-number">03</span><div><strong>运行线弹性分析</strong><small>{model.nodes.length * 3} DOF · {model.elements.length} elements</small></div></div><button type="button" onClick={calculate}><span>开始分析</span><b>→</b></button></div>
        {result ? <><ElementResultPanel model={model} result={result} elementId={selectedElementId} /><ResultsPanel result={result} /></> : <section className="results-placeholder"><span>RESULTS</span><p>完成结构定义后点击“计算”，结果将在此处显示。</p></section>}
      </main>
      <footer><span>StructLab · V0.4</span><p>Member Releases · Euler–Bernoulli · N(x) · V(x) · M(x)</p><span>面向结构力学课堂与自主学习</span></footer>
    </div>
  )
}
