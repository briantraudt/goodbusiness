# Good Business public brand — design lock

Owner direction: Brian Traudt, January 1, 2027 — complete the final master pass, ship the approved site, and lock the public-facing design for now.

## Approved homepage, Portfolio and About pages

- `public/index.html`: near-black background, warm-white type, single approved Handstacks red (#E50026) dot/arrow; wordmark and top-right Contact envelope in header; large **We Build Things.** hero; **Custom apps from $100** directly below; no product logos or hero imagery; About and Portfolio only in footer; Contact envelope opens brian@goodbusinesshq.com. No location line, hero imagery, additional copy, navigation, or sections.
- `public/portfolio/index.html`: heading **Things we've built.**, the 11 existing linked portfolio icons, retained in their original order; no product descriptions or extra marketing copy. Accessible names and hover/focus labels remain.
- `public/about/index.html`: same brand/header with top-right Contact envelope; founder's short bio, heading “I’m Brian.” with Brian linked to LinkedIn, no redundant navigation or location footer. Portrait layout exists but stays hidden until Brian supplies an approved photo. Do not publish the deferred faith/leadership writing or add filler while Brian develops it.
- `public/build/` and `api/build-request.js`: preserve the three-step custom-app intake (no visible step-count text), a single-line first question at normal phone widths, empty-on-focus hints, validation, correct recipient (brian@goodbusinesshq.com), 24-hour confirmation, and no payment requested.

All public Good Business marketing pages use a top-right envelope instead of a textual Contact navigation link. The legacy data catalog and industry pages retain their existing contact-form destination. Private tool workflows are unchanged.

## Accent standard (January 1, 2027)

Use the single Good Business accent `#E50026` from `public/brand-accent.css` for the public website and all Good Business-hosted interface chrome, including portfolio hover marks, intake, Workout, Invoices, Expense Reports, Journal, Gridbook, and HumanMark. Keep text legible with white labels and red indicators or white text on red buttons; do not introduce coral, pink, or another decorative red. Maintain the matching favicon, workout login mark and install icons. On public two-tone links, hover, press and keyboard focus swap the label to accent red and the existing red period or arrow to warm white; return to the original colors on release. The shared neutral foundations are #101010 and #FAFAFA, with neutral grayscale supporting surfaces. Independently branded external apps and product marks retain their own branding; status colors and spreadsheet cell fills retain their functional meanings. The invoice print/email template embeds the same color literals for compatibility.

## Maintenance only for these surfaces

Do not redesign, change public copy/offer, reorder/add/remove portfolio logos, add visual sections, create a new public brand, or alter the layout of the approved public pages or intake without Brian's express direction. Normal non-visual technical SEO, accessibility, broken-link, performance, security, and reliability fixes remain permitted subject to existing authorization, testing, and release gates. Do not make cosmetic changes merely to show activity. This lock does not restrict authorized work on separate tools, private applications, Agent Data catalog/detail pages, or other businesses. Preserve other repo owners' work; narrowly scoped commits only, do not freeze the main branch or disable deployment.

Check the current main before changing, run applicable tests, build, and verify the live domain. Report actual findings and material repairs rather than promising activity.
