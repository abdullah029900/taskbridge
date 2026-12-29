---
name: "TaskBridge Design System"
description: "Enterprise-grade SaaS design system for TaskBridge, combining crisp Indigo brand accents, cool neutral surfaces, and disciplined typographic hierarchy."
---

## Overview

TaskBridge is a modern team collaboration, project management, and accountability SaaS platform built for clarity, trust, and everyday speed. The visual language pairs a **Corporate / Modern** foundation with **Minimalist** restraint—inspired by Linear, Asana, and modern enterprise productivity tools.

- **Brand Personality:** Reliable, transparent, focused, and calm.
- **Target Audience:** Engineering, product, and operations teams who need clear ownership, structured workflows, and fair contribution visibility.
- **Emotional Response:** Confidence and control—dense operational data stays scannable without visual noise, decorative clutter, or gamified gimmicks.

## Colors

The palette is anchored by **Indigo** (`#4F46E5`) for primary actions and active navigation states, set against a **soft neutral white** (`#FFFFFF`) card surface and **very light cool gray** (`#F8FAFC`) application canvas. Text uses **dark navy/charcoal** (`#0F172A`) for primary hierarchy and **muted slate gray** (`#475569`) for secondary metadata.

- **Primary:** Indigo (`#4F46E5`) signals interactive focus, primary CTAs, and active workspace context.
- **Semantic Status:** Green (Success / Done), Amber (Warning / Review / Medium-High), Red (Danger / Overdue / Urgent), and Blue (Information / In Progress) are reserved strictly for status, priority, and data visualization—never decorative backgrounds.

```yaml
colors:
  primary: "#4F46E5"
  on-primary: "#FFFFFF"
  primary-container: "#EEF2FF"
  on-primary-container: "#312E81"
  secondary: "#475569"
  on-secondary: "#FFFFFF"
  secondary-container: "#F1F5F9"
  on-secondary-container: "#1E293B"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-container: "#FEE2E2"
  on-error-container: "#7F1D1D"
  info: "#1D4ED8"
  on-info: "#FFFFFF"
  info-container: "#DBEAFE"
  on-info-container: "#1E3A8A"
  light:
    background: "#F8FAFC"
    on-background: "#0F172A"
    surface: "#FFFFFF"
    surface-dim: "#F1F5F9"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F8FAFC"
    surface-container: "#F1F5F9"
    surface-container-high: "#E2E8F0"
    surface-container-highest: "#CBD5E1"
    on-surface: "#0F172A"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#E2E8F0"
    inverse-surface: "#0F172A"
    inverse-on-surface: "#F8FAFC"
  dark:
    background: "#0B0F19"
    on-background: "#F1F5F9"
    surface: "#111827"
    surface-dim: "#0B0F19"
    surface-bright: "#1F2937"
    surface-container-lowest: "#0F172A"
    surface-container-low: "#111827"
    surface-container: "#1E293B"
    surface-container-high: "#334155"
    surface-container-highest: "#475569"
    on-surface: "#F8FAFC"
    on-surface-variant: "#94A3B8"
    outline: "#64748B"
    outline-variant: "#1E293B"
    inverse-surface: "#F8FAFC"
    inverse-on-surface: "#0F172A"
```

## Typography

**Inter** serves as the single sans-serif family for both headlines and UI body copy, delivering crisp x-height legibility across dense tables, Kanban cards, and analytics charts. **Source Code Pro** is used for task IDs, join codes, API tokens, and tabular numeric codes. All metrics, dates, and table figures use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 52px
    letterSpacing: -0.025em
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: "Inter"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.01em
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.005em
  body-lg:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0em
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0em
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0em
  label-md:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0em
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.01em
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0em
```

## Layout & Spacing

TaskBridge uses a **fixed collapsible left sidebar** (`240px` expanded, `64px` collapsed) and a **sticky topbar** (`56px` height) on desktop, collapsing into a responsive slide-over drawer on tablet (`768px`) and mobile (`390px`). Main content sits inside a fluid container with `24px` desktop padding (`16px` on mobile) and a `1440px` max-width for comfortable scanning. Spacing follows a strict `4px` / `8px` grid.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  3xl: 48px
```

## Elevation & Depth

Hierarchy is established primarily through **surface contrast** (white `#FFFFFF` cards over cool gray `#F8FAFC` canvas) and **crisp 1px hairline borders** (`outline-variant` `#E2E8F0`). Shadows are kept minimal (`0 1px 2px rgba(15, 23, 42, 0.04)`) for cards and subtle (`0 10px 25px -5px rgba(15, 23, 42, 0.08)`) for dropdowns, popovers, and modal dialogs.

- **Do:** Use 1px `outline-variant` borders and tonal surface steps (`surface-container-low` → `surface`) to separate regions.
- **Don't:** Use heavy drop shadows, glassmorphism (`backdrop-blur`), neon glows, or decorative gradients.

## Shapes

Corners are crisp and purposeful—rounded enough to feel modern and approachable, never pill-bloated or overly bubbly.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 10px
  xl: 12px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel immediate and tactile. Hover and active transitions complete within `120ms`, while drawers and modal dialogs enter with a smooth `200ms` decelerating curve. Nothing loops or animates purely for decoration, and `prefers-reduced-motion` is respected.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of Voice:** Clear, direct, objective, and supportive. Avoids hype or buzzwords ("Seamlessly elevate", "Supercharge").
- **Capitalisation:** Sentence case for headings, labels, and table headers; title case only for proper nouns (workspace names, project names, feature names like Contribution Intelligence).
- **Action Labels:** Use specific verb-noun phrases (`Create Task`, `Create Project`, `Invite Member`, `Mark all as read`) rather than generic `Submit` or `OK`.
- **Numbers & Dates:** Format counts with commas (`1,248`), percentages with one decimal or integer (`84%`), and dates consistently (`Dec 28, 2026` or `Due in 2 days`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
