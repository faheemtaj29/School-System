# UI change policy

The design system lives in `src/app/globals.css` (jade/saffron palette, Spectral + Work
Sans + Space Mono, shared panels/forms/buttons). It is intentionally stable.

- **Do not redesign the whole system in one change.** A release may touch only the
  components needed for its feature or bug fix, and must keep existing navigation,
  layouts and CSS class contracts intact.
- **Design-first:** any visual change must follow an approved Figma frame. If no Figma
  frame exists, keep the current design — do not improvise a new look.
- Prefer design tokens (CSS variables) over one-off colours or spacing values.
- Reuse existing components (`Panel`, `Field`, `btn-primary`, print shell, tables) rather
  than introducing parallel UI patterns.
- Branding is data, not redesign: school name/logo are supplied in Settings and rendered
  by the existing components. Never hardcode a school or demo name in a component.
- Verify a visual change on the affected screens only, at desktop and narrow widths,
  before it is included in a release.

Every release must still contain at least one new feature and at least one bug fix;
cosmetic-only changes do not qualify as a release on their own.
