# Project memory

## Product intent & audience

- CampusMart: peer-to-peer marketplace exclusively for UPES students; existing MERN app undergoing a frontend-only revamp.
- Goal: polished, modern, premium-quality marketplace UI/UX; functionality, backend, auth, API integrations, and Cloudinary uploads must remain untouched.

## Brand personality & voice

- Premium but student-friendly; inspired by Back Market's polish, adapted to a campus marketplace.
- Trust-forward tone (UPES-only accounts, zero fees, on-campus pickup).

## Visual design & UX direction

- Locked direction: off-white canvas, deep-green branding, bold "Sora" headlines, "Inter" body, pill buttons, soft shadows/elevation.
- Shared `Layout`: frosted-glass sticky header, branded logo mark, pill nav links with active-page highlight, mobile hamburger menu; dark-green multi-column footer with auth-aware quick links.
- Home: hero with campus photography + floating "trusted by students" card, photo category tiles linking to browse, three-step "how it works," dark trust band, closing CTA.
- Design system stylesheet (replacing old ~700-line `index.css`) keeps all existing class names working so untouched pages already inherit polish.

## Decisions, constraints & rationale

- Restyle via shared CSS design system + minimal markup changes; never rebuild from scratch; keep component logic/props intact.
- Stack: React 18 + Vite SPA in `client/` subfolder (no root-level frontend), react-router v6, no UI libraries; fetch wrapper (`api/client.js`) with JWT from localStorage; `AuthContext` for login/register/session.
- Monorepo layout quirk: project root has no `package.json`; platform preview requires a start command at root. Added minimal root package forwarding dev/build commands to `client/` (no app logic touched); Vite dev server configured to accept the preview panel's proxied host (allowed host, pinned port).
- Shared `ProductForm` handles sell/edit with image validation (max 5, 5 MB, JPG/PNG/WEBP), preview grid, Cloudinary deletion via public IDs — preserve as-is.
- Route table under `Layout`: Home, Products, ProductDetail, Login, Register, Sell, Edit, My Listings, 404; protected pages via `ProtectedRoute`; shared `LoadingMessage`/`ErrorMessage`/`ProductCard`.
- Known prior issues to fix in redesign: plain flat cards, weak hierarchy, text-only header, duplicate list/grid on My Listings (to be merged into dashboard rows).
- Build verified passing (both via root scripts and `client/`); backend untouched.

## Open questions & assumptions

- Assumed one-page-at-a-time rollout; suggested next step: ProductCard + browse (Products) page, then ProductDetail, auth, sell/edit, My Listings, polish pass — order adjustable by user.
- Preview fix awaiting user confirmation that the panel now loads; app not yet visually verified in a browser.
- Browse page plan: sticky search, filter chips/panel, skeleton loaders, refined empty states (not yet confirmed by user).