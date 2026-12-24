# Contributing to fn-monitor

This document outlines the architectural invariants, design decisions, and contribution guidelines for `fn-monitor`. All contributions — whether bug fixes, features, or refactors — will be evaluated against these rules to preserve the library's identity and the trust of its users.

## Design Decisions & Non-Goals

This section establishes the project's boundaries. It explains the rationale behind key architectural choices to help filter out misaligned feature requests and clearly communicates the core design philosophy:

### Purpose Limitations

Do not expand `fn-monitor` into a script-level or module-level monitor. Doing so will break the hidden function-context assumptions used throughout this codebase.

### TypeScript Complaints

Files consisting of unmodified `sval` code may trigger TypeScript complaints. To preserve the original behavior, these are left as-is and marked with `@ts-nocheck`.

### Interpreter Implementation

The package will continue to use AST-walking to interpret code and will not transition to a bytecode implementation. This is an intentional architectural choice: AST-walking preserves the high-level node structure, allowing the `inspector` hook to intercept, mutate, and query individual nodes mid-execution — something a compiled bytecode VM cannot easily replicate.

### Intentional Parser Redundancy

The package uses `meriyah` to parse user functions for speed, but retains `acorn` to avoid breaking or heavily refactoring inherited `sval` code. While carrying two parsers might be viewed by some as "bloat", it is an intentional trade-off that guarantees stability and upstream compatibility without requiring a massive, risky rewrite of the core evaluator. Do not remove `acorn`.

### Intentional Type Redundancy

Although the `acorn` node type is retained for existing `sval` code, the parts of the codebase not inherited from `sval` use the `estree` node type. While this may seem redundant, `estree` is more feature-rich than `acorn`'s equivalent and can be used interchangeably with code expecting `acorn` node types.

### EsNode Export

The `@types/estree` package is intentionally installed as a production dependency (not a devDependency) because the codebase directly exports its `Node` type as `EsNode` for public IntelliSense. This prevents users from having to install an extra package just to get full type support.

### Unminified, Unbundled Distribution

The `dist` folder is a direct mirror of the `src` folder. TypeScript files are compiled to `.js` and `.d.ts` files with no bundling, no minification, and no source maps.

This is an intentional decision, not a missing build step.

**Why:**

- **Transparency:** This package is an interpreter that executes arbitrary JavaScript code. Users must be able to open `dist/` and read every line of code that runs on their system. Minified output would undermine that trust.
- **Debuggability:** Without minification, stack traces point directly to readable code. Users can set breakpoints in `node_modules` and step through the interpreter without needing source maps.
- **Tree-shaking:** Unbundled output allows downstream bundlers (webpack, rollup, esbuild) to tree-shake unused modules. A single bundled file would defeat this.

**Do not submit PRs that bundle, minify, or add source maps to the build output.** The transparency and debuggability of the unminified mirror is a deliberate safety decision that outweighs the marginal bundle size savings.

### Isolation vs. Hard Sandboxing

This package is NOT a security sandbox (like SES or LavaMoat). It will not chase hard sandboxing guarantees. However, contributions that enhance lexical isolation (like the hashed capture keys) are welcome, provided they do not violate the design philosophy outlined later in the document.

### No Dynamic Import Support

This package does not support dynamic imports (`import()`) within functions. Supporting them would require implementing a module loader, which is out of scope for a function-level monitoring tool. If you need dynamic imports, lift them to the native scope and pass the resolved modules via the `captures` property.

### Environment-Agnostic Runtime

This package must not use any runtime dependency specific to a particular environment (Node.js, Deno, Bun, browser, etc.). It should run in any JavaScript runtime that supports ES2024. This ensures portability and prevents environment lock-in.

In practice, this means **no `fs`, `path`, `process`, `Deno.*`, or `Bun.*` imports** anywhere in the source tree.

### Design Philosophy — The Decision Framework

`fn-monitor` prioritizes four values in strict order:

> **Execution Safety > Control > Performance > Convenience**

Every architectural choice in this codebase follows, and must continue to follow, this decision framework. When two values conflict, the higher-priority value wins.

A contribution that:

- **Decreases safety** cannot be accepted.
- **Increases control** must not compromise safety.
- **Decreases control** can only be accepted if it removes manual, redundant work in a way that improves safety or performance.
- **Increases performance** must not compromise safety or control.
- **Decreases performance** can only be accepted if it contributes to safety or control.
- **Increases convenience** can only be accepted if it preserves safety, control, and performance.
- **Decreases convenience** can only be accepted if it contributes to safety or control. If sacrificed for performance, the gain must be tangible.
  
#### A Note on Safety Contributions

Safety is the highest priority, but this does not mean every change labeled "safety" is automatically welcome. A safety contribution must:

- Make incorrect behavior impossible or correct behavior easier, **without** regressing Control or Performance.
- If regressing Control or Performance is truly unavoidable, it must address a **concrete, demonstrable harm** — not a hypothetical one.

Contributions that violate either of these criteria will be rejected.

---

## Architectural Guide

This section provides architectural context to guide your development and ensure your contributions align with the codebase.

### File Origins and Custom Modifications

To maintain the interpreter, it is important to understand which files are native to `fn-monitor` and which are vendored from the upstream `sval` repository.

**Native `fn-monitor` Files:**
Every file located directly under the `src/` folder (except `sval.ts`) originates entirely from `fn-monitor` and does not have a counterpart in the upstream `sval` repository.

**Vendored `sval` Files:**
All other files originate from the `sval` repository. While most of these files only contain minor refactors (like indentation) to fit the project structure, the following files contain noticeable custom modifications specific to `fn-monitor`:

- **`sval.ts`**: It corresponds to the `index.ts` file in the sval repository. It is where the `Sval` class lives. *(Note: The current `index.ts` in this project is the main entry point for `fn-monitor` and does not correspond to the upstream `sval` source.)*
  
- **`evaluate/index.ts`**: Entry points and evaluation orchestration.
  
- **`evaluate/expression.ts`**: The `CallExpression` and `NewExpression` handlers are modified to implement call stack tracking via `addToCallStack`.
  
- **`scope/index.ts`**: Scope class modifications. 
  
- **`share/runner.ts`**: Corresponds directly to `share/async.ts` in upstream `sval`. It includes a type rename from `runAsyncOptions` to `runOptions`.

#### How to identify the custom modifications

To see exactly what `fn-monitor` has changed, compare the files below against their upstream baselines. Diffing the upstream file against the local version will reveal the custom logic you must preserve during a sync.

| `fn-monitor` File | Upstream `sval` Baseline |
| :--- | :--- |
| [`sval.ts`](https://github.com/The-BigMan-tech/fn-monitor/blob/ce3ca2d053378f76195706a3df10d5b0a9d10c48/src/sval-plus.ts) | [`index.ts`](https://github.com/Siubaak/sval/blob/5ce456ad1d729d6d706fadbea6eac772455269e0/src/index.ts) |
| [`share/runner.ts`](https://github.com/The-BigMan-tech/fn-monitor/blob/b5006a2a5b3b353faf7fc3db29e49838de24c387/src/share/runner.ts) | [`share/async.ts`](https://github.com/Siubaak/sval/blob/9b8ef1e43d8fda88a4fed84d3d387b72df7f2c25/src/share/async.ts) |
| [`scope/index.ts`](https://github.com/The-BigMan-tech/fn-monitor/blob/d8806f87e2d07ca9bb338517726162ea4010aee4/src/scope/index.ts) | [`scope/index.ts`](https://github.com/Siubaak/sval/blob/446bed7cbdb24232fe87b4a05ac106611ecf6e81/src/scope/index.ts) |
| [`evaluate/index.ts`](https://github.com/The-BigMan-tech/fn-monitor/blob/278184238ac4fc9818fa13efabeb91ee034c050b/src/evaluate/index.ts) | [`evaluate/index.ts`](https://github.com/Siubaak/sval/blob/9b8ef1e43d8fda88a4fed84d3d387b72df7f2c25/src/evaluate/index.ts) |
| [`evaluate/expression.ts`](https://github.com/The-BigMan-tech/fn-monitor/blob/d8806f87e2d07ca9bb338517726162ea4010aee4/src/evaluate/expression.ts) | [`evaluate/expression.ts`](https://github.com/Siubaak/sval/blob/8b17cc2e77ab0aa2d7e2111c3060394ed78e0bfe/src/evaluate/expression.ts) |


### Evaluator Architecture

There are two evaluator implementations:

1. **The Generator version** (`evaluate` folder): It evaluates nodes via generator delegation, enabling support for lazy nodes like `AwaitExpression` and `YieldExpression`.

2. **The Normal version** (`evaluate_n` folder): It evaluates nodes synchronously.

### Origin of the `evaluate_n` Folder

The upstream `sval` repository does not contain the `evaluate_n` folder directly. Instead, `sval` generates it automatically during its build process to avoid maintaining two separate evaluator implementations.

`fn-monitor`, however, maintains both implementations directly in its `src` directory. This is necessary because the custom modifications are tailored to the specific execution paths of each evaluator. 

The script used to generate the normal evaluator is used in this repository specifically to sync changes efficiently whenever the generator evaluator is updated from the upstream source. (For more details, see the [Syncing changes from sval](#syncing-changes-from-sval) section).

> **Important:** Because of this workflow, please remember that **`evaluate_n/index.ts`** and **`evaluate_n/expression.ts`** also contain custom modifications.

### Tests

#### Test Suite Structure

- **`interpreter` tests**: 200+ tests derived from `sval`. These validate core language semantics.
- **`modifications` tests**: 85+ tests written specifically to cover the custom modifications and the overall behavior of `fn-monitor`.

#### Test Prefixes

Each modification test is prefixed to indicate which evaluator it targets:

| Prefix         | Target                              | Counterpart Required        |
| -------------- | ----------------------------------- | --------------------------- |
| `[Sync]`       | Normal evaluator                    | Yes (`[Async]` counterpart) |
| `[Async]`      | Generator evaluator                 | Yes (`[Sync]` counterpart)  |
| `[Sync-only]`  | Normal evaluator only               | No                          |
| `[Async-only]` | Generator evaluator only            | No                          |
| `[Wrap]`       | Wrapping/parsing step (not runtime) | N/A                         |

#### Coverage Status

Because each evaluator has its own copy of the node handlers, tests must be explicitly written to cover both evaluators independently. Coverage is currently **heavily skewed toward the normal evaluator**. The generator evaluator has incomplete coverage, meaning a change to the generator path can pass the entire test suite while silently breaking it. Please be mindful of this.

**Priority order for closing the gap:**

1. Ensure every `[Sync]` modification test has an `[Async]` equivalent, and vice versa.
2. Interpreter tests currently lack these evaluator-specific prefixes. Therefore, expanding interpreter test coverage for the generator evaluator is postponed until modification tests reach full parity.

Contributions that help close the coverage gap are especially welcome.

### Syncing changes from sval

Updating the interpreter core to match upstream `sval` requires a careful, manual process to protect `fn-monitor`'s custom logic.

1. **Manual File Updates:** To pull the latest changes from the upstream `sval` repository, find the files in this repository that correspond to the updated upstream files. Then, manually overwrite them with the new versions from `sval` in both the `src` and `tests` directories. For the tests, the corresponding files are found under `tests/interpreter/`. **Ensure** that every import of `Sval` is changed to import `SvalPlus`. This has a very specific reason for the test suite, mentioned [here](#sval-compatibility).

2. **Strict Review Process:** Do not push any changes yet. If the previous file was stated to [have custom modifications](#file-origins-and-custom-modifications), you must carefully compare the new state to the old one using version control to surgically re-apply those modifications. Ensure that all modification tests pass before proceeding. You must also ensure that any import of `runAsyncOptions` is renamed to `runOptions` and imported from `runner.ts`. 

3. **Generate the Normal Evaluator:** Since `sval` only keeps the generator evaluator (`evaluate`) directly in its source, run the npm script `gen-normal-evaluator` to sync your changes to the normal evaluator (`evaluate_n`). *Note: Always review the script's output and compare it against the previous version of the normal evaluator, as the script may occasionally require manual adjustments.*
   
4. **Update the Comparison Table:** Include an update to the upstream commit hashes in the [comparison table](#how-to-identify-the-custom-modifications) to reflect the new baseline for future contributors.
   
### ECMAScript (ES) Version Support & Upgrades

The package currently targets ES2024 (`ecmaVer: 2024`). The parser (`meriyah` with `next: true`) is configured to parse modern and upcoming ES features into an AST without issues.

However, when adding support for an ECMAScript version:

- Do not simply bump the `ecmaVer` or assume support solely because the parser succeeds.
- Contributors must ensure that the underlying evaluators support the new node types for that version or upgrade their implementations to do so.

### Sval Compatibility

The extended interpreter class, `SvalPlus` (located in `sval-plus.ts`), is a dual-mode wrapper around the upstream `Sval` class. It is not a pure superset (like TypeScript is to JavaScript). Instead, it operates in one of two mutually exclusive modes, determined by the `useExtensions` flag in the constructor arguments:

#### Sval mode (`useExtensions: false`)

In this mode, extensions are disabled and `SvalPlus` must act as a strict drop-in replacement for `Sval`. Its constructor and public API must be strictly identical or additive to ensure upstream `sval` test suites run seamlessly.

This mode is used solely to run the inherited `sval` test suite unmodified, proving that the custom modifications do not cause regressions in how `sval` interprets code.
  
#### Fn-monitor mode (`useExtensions: true`)

In this mode, extensions are enabled. This mode is used by the exported `monitor()` function and all user-facing code.

*These modes cannot be mixed within a single execution context.*