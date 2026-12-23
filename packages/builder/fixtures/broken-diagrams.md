# Diagrams that do not render

## Working

The one diagram here that renders.

```mermaid
flowchart LR
  A --> B
```

## Broken arrow

An arrow that points at nothing.

```mermaid
flowchart LR
  A -->
```

## Unknown type

A diagram type that mermaid does not have.

```mermaid
nosuchdiagram
  A --> B
```
