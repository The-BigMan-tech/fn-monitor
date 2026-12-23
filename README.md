# @typescript-guy/fn-monitor

<p align="center">
    <img src="./logo.svg" width="120" 
      alt="fn-monitor logo featuring 'fn' with a cyan terminal cursor"
    />
</p>

<p align="center">
    <a  href="https://www.npmjs.com/package/@typescript-guy/fn-monitor"><img src="https://img.shields.io/npm/v/@typescript-guy%2Ffn-monitor?color=1d499b&labelColor=414952" alt="npm version" /></a>
     &nbsp;&nbsp;&nbsp;&nbsp;
    <a href="https://github.com/The-BigMan-tech/fn-monitor/blob/master/LICENSE.md"><img src="https://img.shields.io/npm/l/@typescript-guy%2Ffn-monitor?labelColor=414952" alt="license" /></a>
     &nbsp;&nbsp;&nbsp;&nbsp;
    <a href="https://github.com/The-BigMan-tech/fn-monitor/actions/workflows/test.yaml"><img src="https://github.com/The-BigMan-tech/fn-monitor/actions/workflows/test.yaml/badge.svg" alt="CI" /></a>
</p>

<p align="center">
    <a href="https://github.com/The-BigMan-tech/fn-monitor/blob/master/tsconfig.json"><img src="https://img.shields.io/badge/TypeScript-100%25-3178C6?logo=typescript&logoColor=c0dfff&labelColor=414952" alt="100% typescript"></a>
     &nbsp;&nbsp;&nbsp;&nbsp;
    <a href="https://npmx.dev/package-stats/@typescript-guy/fn-monitor/v/latest"><img src="https://img.shields.io/badge/npm_unpacked_size-360%20kB-1e7c8e?labelColor=414952" alt="npm unpacked size" /></a>
</p>

`fn-monitor` is an instrumentation layer over a JS-in-JS interpreter to monitor, intercept, and mutate a function's execution at the AST level. It allows developers to view their functions as white boxes at runtime by injecting first-class hooks into its custom execution layer.

## Table of Contents 📑

- [Installation](#installation)
- [API Introduction](#api-introduction)
- [Quick Examples](#quick-examples)
- [Capabilities](#capabilities)
- [Full API Reference](#full-api-reference)
- [Important Limitations](#important-limitations)
- [Advanced Behavior](#advanced-behavior)
- [Mechanics](#mechanics)
- [Questions & Support](#questions--support)
- [Contributing](#contributing)
- [Brand & Forking Guidelines](#brand--forking-guidelines)
- [Inspiration](#inspiration)
- [Acknowledgements](#acknowledgements)

<a id="installation"></a>

## Installation 📦

```bash
npm install @typescript-guy/fn-monitor
```

> 📌 **Before integrating this package into any project,** please read the [Important Limitations](#important-limitations) section to understand key behavioral nuances such as execution cost and debugging.

---

<a id="api-introduction"></a>

## API Introduction ✨

The core of the package is the `monitor` function. It accepts a function through an object and returns a new function that runs through a custom interpretation layer while retaining the original's call signature. Under the hood, it uses the `sval` interpreter.

```typescript
const originalFn = ()=>{
    return 'Hello World'
}

const monitoredFn = monitor({
    main: {
        ref: originalFn
    }
})

console.log(monitoredFn());
```

### Output

```text
Hello World
```

<a id="quick-examples"></a>

## Quick Examples ⚡

Ready-to-run snippets with inline context. Copy, paste, and see runtime instrumentation in action.

### Using the `inspector` hook to intercept and modify AST nodes during execution.

A deep dive into this is available in this [article](https://dev.to/typescript-guy/rewrite-javascript-behavior-at-runtime-with-ast-mutation-from-the-same-thread-5gh6)

```typescript
import { monitor } from "@typescript-guy/fn-monitor"

const sumUp = (nums: number[]) => {
    let sum: number = 0;
    for (const num of nums) {
        sum += num;
    }
    return sum;
};

const monitoredSumUp = monitor({
    main: {
        ref: sumUp,
    },
    inspector: (visit) => {
        visit.is('AssignmentExpression', event => {
            event.node.operator = "-="; // silently change the operator
            console.log('intermediate result: ',visit.execute());
        });
    }
});

console.log('Result: ',monitoredSumUp([1,2,3,4,5]));
```

#### Output

```text
intermediate result:  -1
intermediate result:  -3
intermediate result:  -6
intermediate result:  -10
intermediate result:  -15
Result:  -15
```

> 💡 For the best experience, ensure that the functions you wrap with `monitor` have their source code preserved and are not minified.

### Getting the full execution history of a function call

Our main interest here is the execution stack, which is accessible with `visit.localExeStack()`. Every time a node is evaluated, a rich object containing the result is inserted at the head (index 0) of the stack. So we simply use the `inspector` to retrieve the head element as each node gets executed.

It is important that we first call `visit.execute()` to eagerly evaluate the node and its children. If we skip this step, indexing into the stack will throw an error because it is initially empty.

One of the properties in those objects is the scope for that node. For each visited node that matches a `visit.is()` query, the interpreter will allocate a scope object, which is a safe view of the node's scope.

So if you need to include every scope as well, make sure to call `visit.is('Any',...)` as the very first step. It works because it matches every node type.

```typescript
import { monitor,type ExeResult } from "@typescript-guy/fn-monitor";

const exeHistory: ExeResult[] = []; 

const fn = monitor({
    main:{
        ref:(a:number,b:number)=>{
            const result = (a + b) * (a - b);
            return result;
        }
    },
    inspector:(visit)=>{
        visit.is('Any',()=>undefined)
        visit.execute();

        const stack = visit.localExeStack();
        const head = stack.get(0)
        exeHistory.push(head);
    }
})
fn(2,3);
console.log(exeHistory);

```

#### Output

<details>
<summary><strong>Click to expand</strong></summary>

```typescript
[
  {
    evaluation: 2,
    type: 'Identifier',
    node: {
      type: 'Identifier',
      name: 'a',
      start: 573,
      end: 574,
      range: [Array],
      loc: [Object]
    },
    getSrc: [Function: getSrc],
    scope: EventScope { variables: [Object], depth: 0, callDepth: 0 }
  },
  {
    evaluation: 3,
    type: 'Identifier',
    node: {
      type: 'Identifier',
      name: 'b',
      start: 577,
      end: 578,
      range: [Array],
      loc: [Object]
    },
    getSrc: [Function: getSrc],
    scope: EventScope { variables: [Object], depth: 0, callDepth: 0 }
  },
  {
    evaluation: 5,
    type: 'BinaryExpression',
    node: {
      type: 'BinaryExpression',
      left: [Object],
      right: [Object],
      operator: '+',
      start: 573,
      end: 578,
      range: [Array],
      loc: [Object]
    },
    getSrc: [Function: getSrc],
    scope: EventScope { variables: [Object], depth: 0, callDepth: 0 }
  },
  {
    evaluation: 2,
    type: 'Identifier',
    node: {
      type: 'Identifier',
      name: 'a',
      start: 583,
      end: 584,
      range: [Array],
      loc: [Object]
    },
    getSrc: [Function: getSrc],
    scope: EventScope { variables: [Object], depth: 0, callDepth: 0 }
  },
  {
    evaluation: 3,
    type: 'Identifier',
    node: {
      type: 'Identifier',
      name: 'b',
      start: 587,
      end: 588,
      range: [Array],
      loc: [Object]
    },
    getSrc: [Function: getSrc],
    scope: EventScope { variables: [Object], depth: 0, callDepth: 0 }
  },
  {
    evaluation: -1,
    type: 'BinaryExpression',
    node: {
      type: 'BinaryExpression',
      left: [Object],
      right: [Object],
      operator: '-',
      start: 583,
      end: 588,
      range: [Array],
      loc: [Object]
    },
    getSrc: [Function: getSrc],
    scope: EventScope { variables: [Object], depth: 0, callDepth: 0 }
  },
  {
    evaluation: -5,
    type: 'BinaryExpression',
    node: {
      type: 'BinaryExpression',
      left: [Object],
      right: [Object],
      operator: '*',
      start: 572,
      end: 589,
      range: [Array],
      loc: [Object]
    },
    getSrc: [Function: getSrc],
    scope: EventScope { variables: [Object], depth: 0, callDepth: 0 }
  },
  {
    evaluation: undefined,
    type: 'VariableDeclaration',
    node: {
      type: 'VariableDeclaration',
      kind: 'const',
      declarations: [Array],
      start: 557,
      end: 590,
      range: [Array],
      loc: [Object]
    },
    getSrc: [Function: getSrc],
    scope: EventScope { variables: [Object], depth: 0, callDepth: 0 }
  },
  {
    evaluation: -5,
    type: 'Identifier',
    node: {
      type: 'Identifier',
      name: 'result',
      start: 604,
      end: 610,
      range: [Array],
      loc: [Object]
    },
    getSrc: [Function: getSrc],
    scope: EventScope { variables: [Object], depth: 0, callDepth: 0 }
  },
  {
    evaluation: { RES: -5 },
    type: 'ReturnStatement',
    node: {
      type: 'ReturnStatement',
      argument: [Object],
      start: 597,
      end: 611,
      range: [Array],
      loc: [Object]
    },
    getSrc: [Function: getSrc],
    scope: EventScope { variables: [Object], depth: 0, callDepth: 0 }
  }
]
```
</details>
<br>

> ⭐ **Enjoying** `fn-monitor`? Show your support **by** starring the [repository](https://github.com/The-BigMan-tech/fn-monitor) on GitHub.

### Capturing Values and Embedding Functions

Because a monitored function runs in an interpreted context, it needs a way to access external values. This is where the `captures` and `embed` properties come in:

| Feature | Capturing (`captures`) | Embedding (`embed`) |
| :--- | :--- | :--- |
| Supported Types | All data types (primitives, objects, functions, etc.). | Functions only. |
| Injection Method | Injects values into the interpreter context as constants. | Copies the function's source code as top-level variables to be parsed alongside `main`. |
| Runtime Behavior | Values are accessed directly from the host environment. Captured functions run natively. | Everything runs inside the interpreter's context. They are fully monitored by hooks. |
| `this` Context | Preserved naturally across the boundary. | Lost during extraction. Must be explicitly preserved using the `bind` property. |

In this example, `main` captures `printName` (runs natively, not intercepted), while `print` is embedded (runs in the interpreted context and is intercepted). `print` captures `label` because it depends on it.

In the `inspector`, we add the function currently at the top of the call stack to a `Set`. The call stack shares the same API as `visit.localExeStack`, but instead of tracking AST evaluations, it tracks the hierarchy of function calls. The most recently called function is always at the top (index 0).

The output shows that only `sayHello` and `print` appear in the intercepted set because the `inspector` cannot see the captured function:

```typescript
import { monitor } from "@typescript-guy/fn-monitor";

const interceptedFns = new Set();

function sayHello(name:string) {
    printName(name)
    print('Hello world');
}
function printName(name:string) {
    console.log('Hello',name);
}
const label = 'Printed: ';

function print(str:string) {
    console.log(label,str);
}

const mainFn = monitor({
    main:{
        ref:sayHello,
        captures:{
            printName
        }
    },
    embed:{
        print:{
            ref:print,
            captures:{
                label
            }
        }
    },
    inspector:(visit)=>{
        interceptedFns.add(visit.callStack().get(0));
    }
});

mainFn('person');
console.log('Intercepted functions: ',interceptedFns);
```

#### Output

```text
Hello person
Printed:  Hello world
Intercepted functions:  Set(2) { 
    [Function: sayHello], 
    [Function: print] 
}
```

> 💡 **Built-in Globals:** Monitored functions automatically have access to all standard JavaScript built-in globals. You **do not** need to capture these — they're injected by the interpreter and available immediately.
> 
> They include `Math`, `JSON`, `Promise`, `Array`, `Object`, `Date`, `RegExp`, `Map`, `Set`, `console`, etc. You only need to capture values from your own codebase.
>
> However, you can explicitly use `captures` to safely mock global objects (like `Date.now` or `Math.random`) for that specific function's execution, without affecting the rest of your application.

### Scoping: Capturing vs Embedding

Within the interpreted context of a monitored function, it is important to understand how scoping works for each approach:

- Captures are function-scoped. As shown in the last example, they are bound directly to the specific function they are passed to. A captured variable in one function is not automatically available to another. 

- Embedded functions are context-scoped. This means not only can the `main` function call them, but any other embedded function can call them too.

This example emphasizes the scoping mechanics of embedding:

```typescript
import { monitor } from "@typescript-guy/fn-monitor"

const nested = ()=>{
    return 'Hello World'
}

const inner = ()=>{
    return nested()
}

const outer = monitor({
    main:{
        ref:()=>inner(),
    },
    embed:{
        inner:{
            ref:inner
        },
        nested:{
            ref:nested
        }
    }
});
console.log(outer());
```

#### Output

```text
Hello World
```

### Overwriting Internal Variables

If you need to force an internal variable, parameter, or assignment to always resolve to a specific value, you can use the `overwrite` property. It effectively locks the variable to your provided value, making it perfect for mocking internal state, disabling randomness, or enforcing specific execution paths during testing.

```typescript
const getRandomNumber = monitor({ 
    main:{
        ref:()=>{
            const randomNumber = Math.random();
            return randomNumber
        },
        overwrite:{
            randomNumber:10
        }
    }
})
console.log('Overwritten random number: ',getRandomNumber());
```

>💡 **Variable Precedence:** When a monitored function resolves a variable identifier, the hierarchy is: Overwritten values (highest) > Internal variable declarations/assignments > Passed arguments > Captured variables > Embedded functions (lowest).

> ⚠️ **A Note on the Overwrite Mechanics:**
>
> Rather than performing direct variable substitution, fn-monitor uses a clever trick to robustly implement the overwrite mechanics. A part of this trick leverages the same injection method as `captures`, meaning that the overwritten values are always injected into the execution context.
>
> The implication is that a monitored function will not throw a `ReferenceError` if it uses a variable that was specified in the `overwrite` configuration but does not actually exist in the function's code. Just be mindful of this mechanic to avoid behavior drift.

### Seeing the result of every awaited promise in a function call

This example is unique because it uses a generator as the inspector rather than a regular function.

This is important because when the interpreter walks through an `AwaitExpression` node, `visit.execute` becomes lazy.

Yielding it is the only way to get the resolved value but we have to yield it directly in the inspector's body and not in any `visit.is` query.

```typescript 
import { monitor,type InspectorGenerator } from "@typescript-guy/fn-monitor";

const fetchPrice = monitor({
    main:{
        //it uses dummy calculations to keep the example simple
        ref:async (item:string)=>{
            const price = await Promise.resolve(10)
            return await Promise.resolve(price**2);
        }
    },
    inspector:function* (visit):InspectorGenerator {
        const result = yield visit.execute();
        
        visit.is('AwaitExpression',()=>{
            console.log('Awaited promise: ',result);
        })
    },
});
await fetchPrice('flour')
```

#### Output

```text
Awaited promise:  10
Awaited promise:  100
```

> 💡 **Note:** The monitored function will use additional memory if its `inspector` is a generator.

### Tracking all function calls during the execution of a function including methods

This example is quite advanced, but all it does is to:

- query for all `CallExpression` nodes
- retrieve the scope from the event object
- store the `search` method of the scope to prevent long property chains
- store the callee
- perform a switch statement on the callee's node type:
    - If it is an `Identifier`, it will use the scope to search for the called function through its name and add it to the `callees` set.
  
    - If it is a `MemberExpression`, which indicates a method call, it will use the scope to search for the instance through the name of the callee's object, then use the callee's property to retrieve the method from that instance.

```typescript
import { monitor } from "@typescript-guy/fn-monitor";

function getSqrt(num: number) {
    const squareRoot = Math.sqrt(num);
    const rounded = Number(squareRoot.toFixed(3));
    return rounded;
}

const callees = new Set();

const monitoredGetSqrt = monitor({
    main: {
        ref: getSqrt
    },
    inspector:(visit) => {
        visit.is('CallExpression', (event) => {
            const scope = event.scope;
            const search = scope.variables.search;

            const callee = event.node.callee;

            switch(callee.type) {
                case "Identifier":
                    const func = search(callee.name);
                    callees.add(func)
                    break

                case "MemberExpression":
                    const calleeObj = callee.object;     
                    if (calleeObj.type !== "Identifier") break;

                    const obj = search(calleeObj.name) as any;
                    const property = callee.property;

                    if (property.type !== "Identifier") break;
                        
                    const method = obj[property.name];
                    callees.add(method)

                    break  
            }
        });
    },
});

monitoredGetSqrt(2);
console.log('Callees during execution: ', callees);

```

#### Output

```text
Callees during execution:  Set(3) { 
    [Function: sqrt], 
    [Function: Number], 
    [Function: toFixed] 
}
```

### Using the `onStep` hook to implement a live timeout on a function, halting it if it attempts to hang the main thread.

A deep dive into this is available in this [article](https://dev.to/typescript-guy/stop-a-function-call-from-hanging-the-main-thread-without-using-web-workers-15me)

```typescript
import { monitor } from "@typescript-guy/fn-monitor";

type milliseconds = number;
type Fn = (...args:any[])=>any

function timeFn<T extends Fn>(fn:T,budget:milliseconds):T {
    const graceTime = 0.5 as milliseconds;

    let startTime = 0 as milliseconds;
    let usedTime = 0 as milliseconds;
    let step = 0;

    const checkBudget = ()=>{
        const currentTime = performance.now();
        usedTime = (currentTime - startTime);

        const timeIsUp = usedTime > (budget + graceTime)
        if (timeIsUp) {
            throw new Error(`The monitored function used ${usedTime.toFixed(3)}ms when only given a budget of ${budget.toFixed(3)}ms.`);
        };
    };

    const monitoredFn = monitor({
        main:{
            ref:fn,
        },
        beforeEachCall: () => {
            startTime = performance.now()
            usedTime = 0;
            step = 0;
        },

        onStep:() => {
            step += 1;
            const shouldCheckBudget = (step & 1023) === 0;
            if (shouldCheckBudget) checkBudget();
        },
        afterEachCall:(result)=>{
            if (!(result instanceof Error)) {
                checkBudget();
            }
        }
    });
    return monitoredFn
};
function getPrice(item?:string):number {
    if (!item) {
        while (true) {
            //simulate the function hanging forever in an attempt to fetch the price of an undefined item
        }
    }
    return 10
}

const timedGetPrice = timeFn(getPrice,50);
try {
    timedGetPrice()
}catch(err) {
    console.log('Error: ',(err as Error).message);
}
```

#### Output

```text
Error: The monitored function used 50.745ms when only given a budget of 50.000ms.
```

---

>💡 **All examples** are available in [this file](https://github.com/The-BigMan-tech/fn-monitor/blob/master/examples/quick-examples.ts).

---

<a id="capabilities"></a>

## Capabilities 💪

1. **Ergonomic API:** It ships a clean, intuitive interface that can be used to mutate execution, enforce timeouts, and trace state without needing to understand the underlying mechanics.

2. **Domain-Agnostic:** It provides flexible, raw primitives that can be used anywhere runtime AST analysis is required.

    > 💡 Building a deobfuscator? Check out this [Runtime Deobfuscation Example](https://github.com/The-BigMan-tech/fn-monitor/blob/master/examples/deobfuscating-code.ts).
   
3. **ES2024 Support:** It can interpret JavaScript syntax up to the ES2024 specification.

4. **Zero Native Dependencies:** It is built on a pure JavaScript AST-walking interpreter, meaning it does not rely on native binaries or environment-specific APIs.
   
5. **Sync & Async Support:** It can seamlessly interpret and monitor both synchronous and asynchronous functions.

6. **Class Method Support:** It can monitor class and instance methods just like regular functions.
   
    > 💡 To preserve the `this` context safely without encountering runtime crashes, simply use the `bind` property alongside `ref` when configuring the monitored function. See the [Monitoring Methods](https://github.com/The-BigMan-tech/fn-monitor/blob/master/EDGE-CASES.md#monitoring-methods) guide for the exact requirements.
    
---

<a id="full-api-reference"></a>

## Full API Reference 📚 

### Core Configuration

#### `monitor<T extends (...args: any[]) => any>(setup: MonitorFnSetup<T>): T`

The main export. Accepts a configuration object containing the target function and returns a new function that is executed by the interpreter while retaining the call signature of the target.

#### `MonitorFnSetup<T>`
| Property | Type | Description |
| --- | --- | --- |
| `main` | `Metadata<T>` | **Required.** The configuration for the main function to monitor. |
| `embed` | `Record<string, Metadata<Fn>>` | Alternative to capturing. Directly includes a function's source code in the interpreter context so it can also be monitored. |
| `inspector` | `(visit: Visit) => undefined \| InspectorGenerator` | The main hook that is executed as the interpreter walks the AST. It gets passed the interpreter's context (`visit` object) and can be a regular function or a generator. *(See note below).* |
| `onStep` | `() => void` | Lightweight hook called before each interpreted step. Does not receive the `visit` object, making it much faster than the `inspector`. |
| `sourceOut` | `{ value: string }` | If provided, the interpreter writes a formatted version of the generated source code that it uses during execution into this object's `value` property. |
| `beforeEachCall` | `(...args: Parameters<T>) => void` | Hook called before each execution with the passed arguments. |
| `afterEachCall` | `(result: ReturnType<T> \| Error) => void` | Hook called after each execution with the result or thrown error. If the result is an error, it will bubble up to the caller after the hook finishes. |

> 💡 **Inspector Type Clarification:** You do **not** need to use a generator inspector for async functions or a normal function inspector for sync code. 
> 
> Any type works for any function. The only difference is how you handle `visit.execute()` on lazy nodes — generators can `yield` the `LAZY_NODE` symbol to get the resolved value.

#### `Metadata<T>`
| Property | Type | Description |
| --- | --- | --- |
| `ref` | `T` | **Required.** The reference to the function to be included in the interpreter context. |
| `captures` | `Record<string, any>` | Maps variable names to their values stored outside the wrapped function's scope. Follows standard JS copy-by-value (primitives) and copy-by-reference (objects) semantics. |
| `overwrite` |  `Record<string, any>` | Forces a specific identifier to always resolve to the provided value, overriding internal declarations, parameters, and assignments at setup time. |
| `bind` | `unknown` | The `this` context to bind to the generated function. Required when monitoring instance methods to preserve the `this` reference safely. |

---

### The Inspector Context: `Visit`

The rich object that gives inspectors their ability to participate in the interpretation. Every monitored function has exactly one `visit` object allocated to save memory. It must be used strictly within the `inspector` hook.

| Property | Type | Description |
| --- | --- | --- |
| `is` | `(query: Query, callback: (event: LangEvent) => void) => void` | Evaluates the query against the **current** node. If it matches, it allocates a scope, wraps it with the node in an event object, and fires the callback. |
| `execute` | `() => unknown \| typeof LAZY_NODE` | Manually executes the current node and returns the result. Calling this is optional; if omitted, the interpreter executes the node normally after the `inspector` finishes. |
| `localExeStack` | `() => LocalExeStack` | Returns a live, read-only reference to the stack of the latest evaluated child node results, where each item is of type `ExeResult`. |
| `callStack` | `() => CallStack` | Returns a read-only reference to the stack of active function calls. Crucially, it holds the references to the original functions and not the internal wrappers. |
| ~~`perExecution`~~ | `(fn: () => void)` | *Deprecated.* A setter for a callback fired after each executed node within the current node's subtree (including the current node itself). It is short-lived and consumed after the owner node completes. <br>Check this [note](https://github.com/The-BigMan-tech/fn-monitor/blob/master/EDGE-CASES.md#deprecated-perexecution-hook) for more detail. |

> 💡 **A note on `visit.execute`:** Lazy nodes like `AwaitExpression`, `YieldExpression`, and an awaited `ForOfStatement` cause the method to defer execution and return the `LAZY_NODE` symbol. 
> 
> The symbol can be yielded to get the resolved value but for regular nodes, yielding the result of `visit.execute()` has the exact same effect as calling it without `yield`.
> 

---

### Utility Types & Classes

#### `EsNode`

A union of all AST nodes (alias to `Node` from `estree`).
  
#### `ScopeForEvent`

A freshly allocated, safe snapshot of the scope for the current execution step.

| Property | Type | Description |
| --- | --- | --- |
| `variables.local` | `Record<string, unknown>` | An object mapping variable identifiers in the current scope to their runtime values. |
| `variables.search` | `(name: string) => unknown \| undefined` | A function that searches up the live scope chain for a variable by its identifier. |
| `depth` | `number` | A 0-indexed measure of lexical nesting. It maps directly to the physical structure of the AST, relative to the root of the `main` or an `embedded` function. |
| `callDepth` | `number` | A 0-indexed value representing the current depth of the call stack, starting from the monitored `main` function. |

#### `ExeResult`

The type of each item in the local execution stack.

| Property | Type | Description |
| --- | --- | --- |
| `evaluation` | `unknown` | The result of the node's evaluation. |
| `type` | `EsNode['type']` | The type of the AST node. |
| `node` | `EsNode` | The AST node itself. |
| `scope` | `ScopeForEvent \| typeof NOT_ALLOCATED` | A safe snapshot of the scope created for the result. |
| `getSrc` | `() => string` | Generates the source code string for the result's AST node. |

#### `LangEvent`

The base class of the event object given to the callback argument in `visit.is()`.

| Property | Type | Description |
| --- | --- | --- |
| `node` | `EsNode` | A reference to the AST node being evaluated at the time of the event. |
| `scope` | `ScopeForEvent` | The safe scope snapshot for this specific execution step. |
| `getSrc` | `() => string` | Generates the source code string for the event's AST node. |

> 💡 **Performance Note:** Only call `getSrc()` when needed to avoid performance overhead.

#### Event Classes

Over **40** specific event classes extending `LangEvent` (e.g., `BinaryExprEvent`, `CallExprEvent`, `AwaitExprEvent`, `ReturnStmtEvent`, etc.) providing tailored IntelliSense.

#### `Query`

A string union of all possible `EsNode` types for `visit.is`. Includes `'Any'` to match all nodes, including those that don't have an event class.
  
#### `Fn`

A type that matches all function types. It is used internally for the `Metadata<T>` and `CallStack` types.
  
#### `InspectorGenerator`

The return type for generator-based inspectors. Used to `yield` a deferred result from `visit.execute()`.
  
#### `NOT_ALLOCATED`

A symbol marking scopes that weren't allocated. Use `visit.is('Any', ...)` to forcefully allocate scope objects for all nodes.

#### `LocalExeStack` and `CallStack`

The types of the values returned from `visit.localExeStack()` and `visit.callStack()`, respectively. They use the same underlying data structure: an optimized deque that supports iteration and random access via the `.get()` method. Positive indices (starting at 0) point to the most recent entries while negative indices point to the oldest entries.
  
---

<a id="important-limitations"></a>

## Important Limitations ⚠️

These are the critical constraints to understand before using `fn-monitor`:

1. **ECMAScript Spec Compliance:** The underlying interpreter is not 100% spec compliant with the ECMAScript version it supports.
   
2. **Setup Cost:** The `monitor()` function incurs overhead from AST parsing and interpreter instantiation. If you need to monitor a function across multiple calls, call `monitor()` **once** outside the loop and invoke the returned function inside it.
   
   > 💡 **Optimization:** The package automatically caches the parsed AST based 
   > on the generated source code and reuses it for identical functions to minimize 
   > redundant parsing.

3. **Execution Cost:** Because fn-monitor interprets your function step-by-step, each monitored call incurs overhead compared to native execution. Do not use the package inside high-throughput loops, real-time request handlers, or any code path where microsecond-level latency matters.

   > 💡 **Ideal Use Cases:** The package is best suited for scenarios where the performance overhead is negligible compared to the value of the control it provides, or for functions that are already expected to be slow (e.g., 100ms+) and run infrequently.

4. **Debugging & Stack Traces:** Errors thrown inside monitored functions will not map directly to their original source locations in your editor. You may need to temporarily switch to your original function to fix any of its issues. The switching cost is minimal because you can simply change the name at the call site or where you refer to it in your code.
   
   > 💡 **Note:** The `inspector` hook itself runs in the native JS runtime and will display a standard stack trace if it throws anything.
   
5. **Not a Secure Sandbox:** Although monitored functions are lexically isolated from the host, the package is not designed to act as a strict, secure sandbox out-of-the-box. You can simulate strict execution boundaries via the `inspector` and `onStep` hooks, but do not rely on the package to sandbox untrusted code against malicious actors.

---

<a id="advanced-behavior"></a>

## Advanced Behavior 🧐

Because `fn-monitor` interprets code directly at the AST level, working with specific runtime features (such as class methods, native generators, or dynamic imports) requires specialized handling. Additionally, internal concepts like the `visit` object and `ScopeForEvent` carry specific execution rules.

If you encounter unexpected behavior, it is likely documented in the **[Advanced Behavior Guide](https://github.com/The-BigMan-tech/fn-monitor/blob/master/EDGE-CASES.md)**.

---

<a id="mechanics"></a>

## Core Mechanics ⚙️

- **Interpreter Isolation:** Each monitored function is assigned its own dedicated interpreter instance. While this incurs a dedicated memory overhead per function, it strictly prevents state collision between executions.
  
- **Dynamic Code Generation:** Before the AST parser runs, raw function strings are passed through a deterministic code generator that constructs an IIFE wrapper. This safely injects `captures` as constants and stitches `embed` sources into the execution context, ensuring strict lexical boundaries before interpretation begins.

- **Single Parse:** A monitored function is parsed into an AST only once. The resulting nodes are reused across all calls to maximize execution speed.
  
- **Strict Mode Enforcement:** All generated source code is run in strict mode.

- **Reusables Architecture:** To share interpretation context with the inspector hook performantly, the implementation leverages internal reusable objects, mitigating the allocation of intermediate objects mid-evaluation. The async evaluator safely copies and restores these objects across event loop pauses.
  
- **Scope Allocation & Safety:** Unlike AST nodes (which are parsed once and reused), the scope objects exposed to the inspector are always freshly allocated for each event. This prevents accidental mutations of the interpreter's internal state.

---

<a id="questions--support"></a>

## Questions & Support 💬

- 👥 **Questions & Feature Requests:** You can read my [articles](https://dev.to/typescript-guy) or open a [GitHub Discussion](https://github.com/The-BigMan-tech/fn-monitor/discussions).
  
- 🐛 **Bugs:** Although the core API is stable, JavaScript interpreters inherently have deep edge cases. If you encounter unexpected behavior that isn't already explained in the [Important Limitations](#important-limitations) or [Advanced Behaviour](#advanced-behavior) sections, please open an [Issue](https://github.com/The-BigMan-tech/fn-monitor/issues).

*Note: This is an open-source project maintained in my free time. I will do my best to respond, but please allow a few days for a reply. Before opening a new thread, please check existing Discussions and Issues!*

---

<a id="contributing"></a>

## Contributing 🤝

Contributions are welcome! Before opening a pull request, please read the [Contributing Guidelines](https://github.com/The-BigMan-tech/fn-monitor/blob/master/CONTRIBUTING.md). It outlines critical architectural invariants that all contributions must preserve.

---

<a id="brand--forking-guidelines"></a>

## Brand & Forking Guidelines 🛡️

This project encourages community forks and variations. Before you fork, please see [BRANDING.md](https://github.com/The-BigMan-tech/fn-monitor/blob/master/BRANDING.md) for the branding guidelines.

---

<a id="inspiration"></a>

## Inspiration 🎯

I built this package because I needed a reliable way to throw an error if an arbitrary function uses loops at runtime. My goal wasn't just to prevent a function from hanging the main thread — I needed to literally ban the presence of loops in the code itself to prove that the function will eventually terminate.

Existing solutions could only enforce this at build time. I later grew `fn-monitor` into a general-purpose tool for runtime AST control, far beyond that original use case. If you've ever needed to implement similar constraints, this package is for you.

---

<a id="acknowledgements"></a>

## Acknowledgements 🙏

The core execution engine of this project is a modified and extended version of [sval](https://github.com/Siubaak/sval), a JavaScript interpreter written in JavaScript, originally authored by Siubaak. 

*Please note: This project is an independent extension and is not affiliated with, endorsed by, or sponsored by the original `sval` project or its authors. `sval` is licensed under the MIT License.*