# Diagrams that render

## Flow

A flowchart.

```mermaid
flowchart LR
  A[Glossary] --> B[Site]
```

## Sequence

A sequence diagram.

```mermaid
sequenceDiagram
  Builder->>Chrome: render
  Chrome-->>Builder: SVG
```
