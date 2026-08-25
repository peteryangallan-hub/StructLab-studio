# StructLab — 2D Frame Analysis Studio

StructLab is a browser-based teaching and exploration tool for small-displacement, linear-elastic analysis of two-dimensional beams and frames. It combines an interactive SVG model editor with an Euler–Bernoulli frame finite element solver that runs entirely in the browser.

The current release is **V0.4**. It supports nodes, frame members, common support conditions, nodal loads, full-member uniform loads, member-end moment releases, structural deformation, and axial-force, shear-force, and bending-moment diagrams.

## 1. Problem This Project Solves

Learning structural analysis often requires students to move between a geometry sketch, support and load definitions, numerical calculations, and internal-force diagrams. General-purpose engineering software can be too complex for introductory classroom demonstrations, while static diagrams do not let students explore how a model changes.

StructLab provides a focused environment in which students and instructors can:

- build a small 2D beam or frame model visually;
- modify geometry, supports, loads, section properties, and moment releases;
- solve the model without installing a desktop analysis package or configuring a backend;
- inspect displacements, support reactions, member-end forces, and sampled section forces;
- connect the structural model with its deformed shape and `N`, `V`, and `M` diagrams.

It is intended for education, demonstrations, and small verification examples. It is **not** a replacement for validated professional structural-design software.

## 2. Main Features

### Interactive model editing

- Create and edit nodes using global `X` and `Y` coordinates in metres.
- Create members by selecting their start and end nodes.
- Edit member properties: elastic modulus `E`, cross-sectional area `A`, and second moment of area `I`.
- Add fixed, pinned, or horizontal roller supports.
- Add nodal forces `Fx`, `Fy`, and nodal moments `M`.
- Add a uniform load `q` over the full length of a member in its local `y` direction.
- Enable an independent bending-moment release at the local `i` end, local `j` end, or both ends of a member.
- Use optional `0.5 m`, `1 m`, or `2 m` grid snapping when creating nodes.
- Select objects from either the SVG canvas or the data tables and edit them in the properties panel.
- Fit the current model to the canvas and clear the model when starting over.

### Browser-based finite element analysis

- Linear-elastic 2D Euler–Bernoulli frame elements with three degrees of freedom per node: `u`, `v`, and `θ`.
- Global stiffness assembly and constrained-degree-of-freedom reduction.
- Partial-pivoting Gaussian elimination without explicitly inverting the global stiffness matrix.
- Consistent nodal-load vectors for full-member uniform loads.
- Static condensation and result recovery for member-end moment releases.
- Validation of missing supports, zero-length members, invalid `E/A/I` values, invalid references, and singular or unstable models.

### Results and visualization

- Original structural geometry.
- Deformed shape with automatic or user-selected magnification.
- Axial-force diagram `N`.
- Shear-force diagram `V`.
- Bending-moment diagram `M`, drawn on the tension side.
- Automatic or manual diagram scale.
- Node displacement and rotation table.
- Support reaction table.
- Local member-end force table in the order `[N1, V1, M1, N2, V2, M2]`.
- Selected-member end results and sampled extrema for `N`, `V`, and `M`.
- Pointer inspection of nearby member-section values on the SVG canvas.

### Built-in examples

The case library currently contains four models:

1. Cantilever beam with a concentrated load at the free end.
2. Simply supported two-element beam with a concentrated load at midspan.
3. Fixed-base portal frame with a horizontal nodal load and a full-member uniform load on the beam.
4. Simply supported beam with moment releases at both member ends and a full-member uniform load.

### Technology

- React 19
- TypeScript
- Vite
- SVG
- Vitest

No backend, database, account system, or cloud storage is used.

## 3. Installation

### Prerequisites

- A recent Node.js version supported by Vite 8.
- `pnpm`.

Clone or download the project, enter the project directory, and install the locked dependencies:

```bash
pnpm install
```

Start the development server:

```bash
pnpm dev
```

Open the local URL printed in the terminal. By default, the Vite configuration binds to `127.0.0.1`.

Create a production build:

```bash
pnpm build
```

Run the automated solver, geometry, release, validation, and modeling tests:

```bash
pnpm test
```

Use watch mode while developing tests:

```bash
pnpm test:watch
```

## 4. Usage

### Start from an example

1. Select one of the four cases in the **Case Library**.
2. Inspect the nodes, members, supports, and loads in the left-hand tables.
3. Select a node or member on the canvas to open its editable properties on the right.
4. Click **Start Analysis**.
5. Switch between the structure, deformation, axial-force, shear-force, and bending-moment views.
6. Select a member to inspect its end forces and sampled extrema.

### Build or modify a model

The top modeling toolbar provides five modes:

- **Select** — select a node or member and edit its properties.
- **Node** — click the SVG canvas to create a node.
- **Member** — click two existing nodes in order to create a member.
- **Support** — select a node and assign a support condition.
- **Load** — select a node and assign `Fx`, `Fy`, and `M`.

Full-member uniform loads and member-end moment releases are edited from the selected member's properties. Press `Esc` to cancel the current modeling operation. Use **Fit View** to fit all nodes into the canvas.

Any model edit marks the previous analysis result as stale. Run the analysis again before relying on the displayed results.

### Units

The solver uses SI units internally. The interface uses the following input and output units:

| Quantity | Interface unit |
| --- | --- |
| Node coordinates | `m` |
| Elastic modulus `E` | `Pa` |
| Area `A` | `m²` |
| Second moment of area `I` | `m⁴` |
| Nodal forces `Fx`, `Fy` | `kN` |
| Nodal moment | `kN·m` |
| Uniform load `q` | `kN/m` |
| Translational displacement | `mm` |
| Rotation | `rad` |
| Reactions and axial/shear forces | `kN` |
| Bending moments | `kN·m` |

### Coordinate and sign conventions

- Global `+X` points right and global `+Y` points up.
- Positive nodal rotation and nodal moment are counter-clockwise.
- An element's local `x` axis runs from its start node `i` to its end node `j`.
- The local `y` axis is obtained by rotating the local `x` axis counter-clockwise by 90 degrees.
- A positive uniform load `q` acts along local `+y` and covers the complete member.
- Section axial force is positive in tension.
- Section shear follows `dM/dx = V` in the element's local coordinate system.
- Section bending moment is positive for sagging and negative for hogging. Moment diagrams are drawn on the tension side.

For a member without intermediate concentrated loads, the displayed section forces are derived from the local start-end action convention as:

```text
N(x) = -N1
V(x) =  V1 + qx
M(x) = -M1 + V1·x + qx²/2
```

## 5. Input and Output Example

### Example input: built-in cantilever case

The following object is the internal model behind **Case 01**. The current interface does not import JSON files; users create or edit the same data through the canvas, tables, and properties panel.

```ts
{
  nodes: [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 4, y: 0 }
  ],
  elements: [
    {
      id: 1,
      startNode: 1,
      endNode: 2,
      E: 210e9,
      A: 0.02,
      I: 8e-5
    }
  ],
  supports: [
    { nodeId: 1, type: "fixed" }
  ],
  nodalLoads: [
    { nodeId: 2, fx: 0, fy: -20, moment: 0 }
  ],
  uniformLoads: []
}
```

This model represents a `4 m` cantilever with a `20 kN` downward load at its free end.

### Expected output

After clicking **Start Analysis**, the application reports values equivalent to:

```text
Node 2 displacement:
  Ux       =  0.0000 mm
  Uy       = -25.3968 mm
  Rotation = -0.009524 rad

Node 1 support reaction:
  Rx =  0.0000 kN
  Ry = 20.0000 kN
  M  = 80.0000 kN·m

Displayed section-force functions for Element 1, 0 <= x <= 4 m:
  N(x) = 0 kN
  V(x) = +20 kN
  M(x) = -80 + 20x kN·m
```

The corresponding visualization shows a constant positive shear diagram and a linear hogging moment diagram that changes from `-80 kN·m` at the fixed end to `0` at the free end.

## Current Scope and Limitations

StructLab currently supports small-displacement, linear-elastic, planar Euler–Bernoulli frame analysis only. The following are not implemented:

- shear deformation;
- axial or shear releases;
- semi-rigid connections or rotational springs;
- partial-member, triangular, or trapezoidal distributed loads;
- concentrated loads applied inside a member;
- support settlement, temperature loading, or load combinations;
- second-order effects, dynamics, material or geometric nonlinearity;
- three-dimensional analysis;
- canvas pan/zoom or direct node dragging;
- model file import/export, authentication, or cloud persistence.

Some combinations of supports and member releases create mechanisms. The editor permits these models, but the solver reports a singular or unstable structure instead of returning misleading results.

## Project Structure

```text
src/
  components/   React controls, tables, SVG canvas, and result panels
  examples/     Four built-in teaching models
  fem/          Framework-independent finite element engine
  modeling/     Model editing operations and interaction types
  tests/        Analytical, geometry, release, validation, and editing tests
  utils/        Coordinate, deformation, section-force, and diagram helpers
```

## Verification

The test suite checks analytical cantilever and simply supported beam solutions, full-member uniform loads, section-force conventions, deformation geometry, diagram orientation, model editing, invalid input handling, member-end moment release condensation, released-member force recovery, and unstable mechanisms.
