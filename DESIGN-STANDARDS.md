# Dale's Auto Body: Design Standards

## Purpose

This is the working design reference for daleskc.com (the public homepage) and /portal (the owner's installable job-management app). Both should look, feel and behave like an Apple product. Apple's Human Interface Guidelines (HIG) are the source of truth: https://developer.apple.com/design/human-interface-guidelines/. Every rule below comes from a HIG page and is tagged with it, e.g. `[HIG: Buttons]`. The HIG is written for native apps, so where a rule needs a web equivalent it is marked **(translation)**. Translations are our reading of the HIG, not Apple's words. Where the HIG gives a number, the number is used. Where the HIG gives none, the rule names a site decision, labelled as one. When a page and this document disagree, the page is wrong.

Scope note: the HIG source set used here has no VoiceOver page or iOS layout-margin table. Rules on those topics come from what Accessibility, Icons, SF Symbols, Typography and Layout say. No numbers have been brought in from elsewhere.

Brand tokens (from `css/style.css`): navy `#0f2740`, ink `#0d1c2a`, rust `#F54503`, amber `#e8bf57`, cream `#f5eee2`, stone `#d8cabc`, muted `#8fa0b6`. Fonts: Bebas Neue (display), Work Sans (body).

---

## 1. Principles

Taken from [HIG: Design principles]. Hierarchy, harmony and consistency come from the same page and from Layout, Color and Branding.

| Principle | What it means on this site |
|---|---|
| Create value / Keep focused | Homepage: one job, which is getting the visitor to call or come by. Portal: jobs, customers, estimates, invoices. Nothing else. |
| Stay out of the way | Put the phone number and address in the first screen, and open the portal straight onto today's jobs. |
| Give people the freedom to explore | No forced flows. Any guided step can be skipped or escaped. |
| Help people recover from mistakes | Papa can undo or back out of anything except permanent deletes, which ask first. |
| Be transparent / Keep information safe | Collect only the customer data a job needs. Say why each field is asked for. |
| Use concepts people know | Use iPhone patterns: a bottom tab bar, sheets with Cancel and Done, a back chevron and swipe-to-dismiss. |
| Keep visuals and interactions consistent | Once an element has a look and behaviour, it has them everywhere, on both the homepage and the portal. |
| Provide clear feedback | Every tap shows a press state. Every save shows that it is saving, then that it saved. Every failure says why. |
| Design for everyone | Older users, low vision, large text and one-handed use are the default case, not edge cases. |
| Preserve a person's context | Controls stay in fixed, predictable places. The portal reopens where Papa left it. |
| Consider a variety of input methods | Touch first, but everything also works with a keyboard, Voice Control and a screen reader. |
| Include just what's necessary / Be concise | Use the fewest words and controls that do the job. |
| Establish hierarchy | One clearly most-important thing per screen, by size, weight and position. |
| Harmony | Brand colour lives in the content layer. Controls stay calm and familiar. [HIG: Color], [HIG: Branding] |
| Quality sets the tone | Precise wording, sharp images and smooth, short animation. |
| Don't mistake delight for decoration | No ornament that slows down a call or a job update. |

---

## 2. Rules by area

Each rule is a numbered, checkable statement. "px" means CSS px. See Web translation notes for pt → px.

### 2.1 Accessibility

**Vision and text size**
1. Body text defaults to 17 px or larger. No text is smaller than 11 px anywhere. [HIG: Accessibility] [HIG: Typography] (iOS default 17 pt, minimum 11 pt; pt → px translation)
2. Text can be enlarged to at least 200% (browser zoom and iOS text-size settings) with no loss of content or function. [HIG: Accessibility]
3. All font sizes are in `rem` or `em`, never fixed `px`, so they follow the user's text-size setting. **(translation)** of Dynamic Type [HIG: Typography]
4. At the largest text size, no text that matters is truncated. Rows grow taller, and side-by-side items stack vertically. [HIG: Typography] [HIG: Layout]
5. The hierarchy stays the same at large sizes. Primary elements stay at the top. [HIG: Typography]
6. Icons that carry meaning scale with the text (sized in `em`). [HIG: Typography]
7. No Ultralight, Thin or Light weights. The minimum is Work Sans 400. [HIG: Typography]
8. If a custom font has thin strokes, set it larger than the minimums. [HIG: Accessibility]

**Contrast**
9. Text up to 17 px: contrast at least 4.5:1. Text 18 px and larger: at least 3:1. Bold text: at least 3:1. [HIG: Accessibility]
10. Site decision: for custom foreground and background pairs, aim for 7:1, especially for small text. Never go below 4.5:1 for body text in either appearance. [HIG: Dark mode]
11. Contrast is checked in both light and dark appearances. [HIG: Accessibility] [HIG: Dark mode]
12. Under `prefers-contrast: more`, colours shift to a higher-contrast set. [HIG: Accessibility] [HIG: Color] **(translation)**
13. Icons and control boundaries meet the same contrast minimums as text. [HIG: Accessibility] ("foreground text and icons")

**Color-independence**
14. No information relies on colour alone. Status, errors, selection and required fields each also carry text, an icon or a shape change. [HIG: Accessibility] [HIG: Color]
15. Avoid red/green and blue/orange as the only difference between two states. [HIG: Accessibility]

**Screen readers, labels and voice**
16. Every icon-only control has an accessible name (`aria-label` or visually hidden text) that describes its action. [HIG: Icons] [HIG: SF Symbols]
17. Every meaningful image has `alt` text. Decorative images use `alt=""`. [HIG: Accessibility] [HIG: Icons]
18. Visible labels match accessible names, so Voice Control commands like "tap Save" work. [HIG: Accessibility]
19. Charts have a text summary plus labelled values. [HIG: Charting data]

**Motor and hit targets**
20. Every tappable target is at least 44×44 px. 28×28 px is the absolute floor, allowed only for dense secondary controls that have spacing around them. [HIG: Accessibility] [HIG: Buttons]
21. Spacing: about 12 px between bordered or filled controls, and about 24 px around the visible edges of borderless controls such as text links and bare icons. [HIG: Accessibility]
22. No multi-finger or custom gestures. Every gesture has an on-screen button that does the same thing (for example swipe-to-delete has a Delete button, and swipe-to-dismiss has a Cancel button). [HIG: Accessibility]
23. Everything works with a keyboard alone: logical tab order, visible focus, Esc closes overlays, and no overriding of system shortcuts. [HIG: Accessibility] [HIG: Alerts]

**Cognitive and motion**
24. Nothing auto-dismisses on a timer when it carries information or an action. Prefer explicit dismissal. [HIG: Accessibility]
25. No autoplaying audio or video without visible start and stop controls. [HIG: Accessibility]
26. No fast-moving or blinking animation. Under `prefers-reduced-motion: reduce`, remove zoom, scale, parallax and slide transitions, and replace them with fades or nothing. [HIG: Accessibility] [HIG: Motion]
27. Captions or transcripts accompany any video with speech. [HIG: Accessibility]
28. Portal: break multi-step work into one decision per screen, and ask twice before any hard-to-recover action. The HIG gives this for Assistive Access. We apply it by default because of who uses the portal. [HIG: Accessibility]

### 2.2 Color and dark mode

1. Each colour has one meaning. Rust means "interactive or primary". Rust is never used for decorative non-interactive text. [HIG: Color]
2. Every custom colour has a light value, a dark value, and a higher-contrast value for each. [HIG: Color]
3. Colours are defined as semantic CSS custom properties by role (`--label`, `--label-secondary`, `--bg`, `--bg-secondary`, `--separator`, `--link`, `--accent`), not by hue. Components use role tokens only. [HIG: Color] [HIG: Dark mode] **(translation)**
4. Text uses a four-level label hierarchy: primary, secondary, tertiary (unavailable items), and quaternary (watermarks only). [HIG: Color] [HIG: Labels]
5. Backgrounds use a three-level hierarchy: primary for the view, secondary for groups inside it, and tertiary for groups inside those. [HIG: Color]
6. Both pages follow `prefers-color-scheme`. There is no in-app light/dark toggle. [HIG: Dark mode]
7. Dark mode is not a plain inversion. Backgrounds get dimmer and foregrounds brighter. Raised surfaces (sheets, popovers) use a lighter "elevated" background than the base. [HIG: Dark mode]
8. Images with white backgrounds are slightly dimmed in dark mode. [HIG: Dark mode]
9. Icons and logos are checked in both appearances. Supply a separate dark asset where an edge disappears. [HIG: Dark mode]
10. Colour is checked outdoors in sun and indoors in dim light on a real phone. [HIG: Color]
11. Accent colour goes on the background of the single primary control, not on its label, and never on the backgrounds of several controls. [HIG: Color]
12. Where content behind a control is colourful, the control's label is monochrome. [HIG: Color] [HIG: Buttons]
13. Content at rest (the top of a scrolled view) keeps controls legible. Colourful content may pass under controls only while scrolling. [HIG: Color]
14. Images carry an sRGB colour profile. [HIG: Color] [HIG: Images]

### 2.3 Typography

1. Use at most two type families plus the system stack: Bebas Neue (display) and Work Sans or the system font. IBM Plex Mono and Georgia are removed from the UI. [HIG: Typography]
2. Bebas Neue is used for headlines only, never for body, labels, buttons in the portal, or any text under 28 px (site decision on legibility). [HIG: Branding] [HIG: Typography]
3. Body copy and captions use Work Sans (homepage) or the system font stack (portal). [HIG: Branding] ("custom font for headlines … system fonts for body copy and captions")
4. A defined set of text styles (Large Title, Title 1–3, Headline, Body, Callout, Subheadline, Footnote, Caption) is declared once as CSS classes or tokens. No one-off sizes. [HIG: Typography]
5. Hierarchy is shown by size, weight and colour together, and survives text scaling. [HIG: Typography]
6. Emphasis uses a heavier weight (Semibold or Bold), not a new font. [HIG: Typography]
7. Text blocks of 3 or more lines never use tight leading. Long passages use looser leading (site decision: `line-height` ≥ 1.4 for body). [HIG: Typography]
8. Custom fonts respect bold-text and larger-text settings, the same as system fonts. [HIG: Typography]
9. When text grows, prioritise what matters. Content grows and chrome (for example tab labels) need not. [HIG: Typography]
10. Useful text (phone number, address, invoice number, error messages) is selectable and copyable. [HIG: Labels]

### 2.4 Layout and spacing

1. Order content by importance, top then leading edge. The homepage puts the call action and hours in the first viewport at 375×667. [HIG: Layout]
2. Align elements on shared edges. Use indentation only to show that an item belongs to the one above it. [HIG: Layout]
3. Group related items with space, containers or separators. [HIG: Layout]
4. Use progressive disclosure (`<details>`, "Show more", drill-in) instead of showing everything. [HIG: Layout]
5. No content or control sits under the notch, Dynamic Island or home indicator: `viewport-fit=cover` plus `env(safe-area-inset-*)` padding on fixed headers, tab bars and full-bleed sections. [HIG: Layout] **(translation)**
6. Layout responds to available width (media or container queries), never to user-agent or device sniffing. [HIG: Layout] (size classes, not device type)
7. Works in portrait and landscape, and at 320 px to 1440 px wide, with no horizontal scroll. [HIG: Layout]
8. Functions are the same at every width. Only how many are visible at once changes. [HIG: Layout]
9. Background images scale to fill (`object-fit: cover`) and are never stretched out of proportion. [HIG: Layout]
10. Full-bleed backgrounds extend under the fixed header and tab bar. [HIG: Layout]
11. Spacing between repeated items (cards, rows, fields) is identical. [HIG: Layout]
12. Test the smallest (320 px, largest text) and largest layouts first. [HIG: Layout]
13. Site decision: spacing uses a single scale (4, 8, 12, 16, 24, 32, 48 px) and side margins are at least 16 px. The HIG gives no iOS margin number in the source set, so this is a site value.

### 2.5 Materials and depth

1. Translucent "glass" (`backdrop-filter: blur()`) is used only for the control layer: fixed header, tab bar and toolbars. It is never used for content (cards, sections, page backgrounds). [HIG: Materials] **(translation)**
2. Use it sparingly, on the most important functional elements only. [HIG: Materials]
3. Where text sits on a translucent surface, the blur is strong enough to keep contrast. Text-heavy surfaces (sheets, alerts) use the regular, more opaque variant. [HIG: Materials]
4. A highly translucent ("clear") surface over a bright photo gets a dark dimming layer at 35% opacity. Over dark imagery none is needed. [HIG: Materials]
5. Pick a surface by its role, not for the tint it gives. [HIG: Materials]
6. Under `prefers-reduced-transparency: reduce`, translucent surfaces become opaque. [HIG: Materials] [HIG: Dark mode] **(translation)**
7. Content scrolling under a bar is faded or blurred at the bar's edge (a scroll-edge effect), rather than the bar getting a solid fill. [HIG: Layout] [HIG: Toolbars]
8. Content-layer depth (cards on a page) uses solid background levels (primary, secondary, tertiary), not glass. [HIG: Materials] [HIG: Color]

### 2.6 Buttons and controls

1. Every button's hit region is at least 44×44 px. [HIG: Buttons]
2. Every custom button has a visible pressed state (`:active`), plus a visible `:focus-visible` state. [HIG: Buttons] [HIG: Accessibility]
3. One prominent (filled accent) button per view, two at most. [HIG: Buttons] [HIG: Toolbars]
4. The preferred option is set apart by style (filled versus plain), not by size. Buttons in one set are the same size. [HIG: Buttons]
5. Labels are short verbs or verb phrases: "Call Now", "Get Directions", "Save Job", "Send Invoice". [HIG: Buttons] [HIG: Writing]
6. Icon-only buttons use a familiar icon for a familiar action (see 2.14). Use text when it is clearer. [HIG: Buttons]
7. Roles: primary (accent fill), normal, cancel, destructive (red). The primary role never goes on a destructive button, even when deleting is the likely choice. [HIG: Buttons]
8. A button whose action takes more than an instant shows a spinner inside the button and changes its label ("Save" → "Saving…"), and cannot be tapped twice. [HIG: Buttons]
9. A label ends in "…" when the button or menu item opens a view that asks for more input before the action completes. [HIG: Buttons] [HIG: Menus]
10. Buttons have a visible shape and fill, except inside bars, menus and alerts, where the container supplies it. [HIG: Buttons]
11. Primary actions on phones may span the full width. Two side-by-side buttons share one height. [HIG: Buttons]
12. Toggle-style buttons (filters) show state by changing background or fill, not colour alone. [HIG: Toggles]
13. Unavailable controls look dimmed and don't respond, and the reason is discoverable. [HIG: Menus] [HIG: Feedback]

### 2.7 Navigation

**Portal tab bar**
1. A bottom tab bar is used for navigation only (for example Jobs, Customers, Estimates, Invoices), never for actions. [HIG: Tab bars]
2. Five or fewer tabs. No "More" overflow tab. [HIG: Tab bars]
3. Every tab has an icon and a one-word label. Icons use the filled style. [HIG: Tab bars] [HIG: SF Symbols]
4. The tab bar stays visible on every screen except when a modal covers it. [HIG: Tab bars]
5. Tabs are never hidden or disabled. An empty section explains why it is empty. [HIG: Tab bars]
6. Each tab keeps its own navigation state when switching tabs. [HIG: Tab bars]
7. Badges (a red oval with a white number or "!") are used only for critical items, such as an overdue invoice. [HIG: Tab bars]
8. The tab bar sits above `env(safe-area-inset-bottom)`. [HIG: Layout] **(translation)**

**Toolbars and titles**
9. Each portal screen has a title under 15 characters that names the screen, not the app (not "Dale's"). [HIG: Toolbars]
10. Large title at the top of a list screen, which shrinks to a standard title on scroll. [HIG: Toolbars]
11. Back is the standard leading chevron, with no "Back" text label, and has the accessible name "Back". It returns to the previous screen and always behaves the same way. [HIG: Toolbars]
12. Toolbar items: back on the leading edge, title, and on the trailing edge the single primary action (for example Done or Save) in prominent style. [HIG: Toolbars]
13. At most three groups of toolbar items. Less-used actions go in a "More" (ellipsis) menu. [HIG: Toolbars]
14. A text-labelled action is never placed directly next to an icon action without fixed space between them. [HIG: Toolbars]
15. Toolbar icons are borderless. [HIG: Toolbars]
16. Browser Back (and the iOS edge swipe in standalone mode) maps to in-app back: each screen is a history entry. [HIG: Toolbars] [HIG: Web views] **(translation)**

**Homepage**
17. Homepage navigation is minimal (in-page anchors). The primary action is never hidden in a menu. [HIG: Design principles] [HIG: Branding]

**Search (portal)**
18. One search location, which searches everything (jobs, customers, plates), shows its scope in the placeholder, offers recent searches, and has a "Clear" option for history. [HIG: Searching]

### 2.8 Feedback, loading and progress

1. Feedback matches significance. Status is shown passively and in place; possible data loss interrupts. [HIG: Feedback]
2. Status is shown inline near the item it describes (for example "Updated 2 min ago" under the jobs list title). [HIG: Feedback] [HIG: Progress indicators]
3. A significant completion ("Invoice sent to Ann Lee") gets a confirmation. Routine saves do not. [HIG: Feedback]
4. When an action can't be done, say so and say why ("Add a phone number to text this customer."). [HIG: Feedback]
5. Feedback is delivered by at least two of: text, icon, colour, motion. [HIG: Feedback]
6. Show something immediately: layout skeletons or cached data, never a blank screen. [HIG: Loading]
7. Other parts of the app stay usable while something loads. [HIG: Loading]
8. Use a determinate bar when progress is measurable (photo upload, PDF generation), and a spinner otherwise. [HIG: Progress indicators]
9. Progress is reported accurately and evenly, and never stalls. If it stalls, explain what's wrong. [HIG: Progress indicators]
10. A spinner never changes into a bar, or the other way round. [HIG: Progress indicators]
11. Progress descriptions are specific ("Uploading 3 of 5 photos"). Never just "Loading…". [HIG: Progress indicators]
12. Long operations offer Cancel. If cancelling loses work, confirm first. [HIG: Progress indicators]
13. Progress indicators always appear in the same place. [HIG: Progress indicators]
14. Data refreshes automatically. Pull-to-refresh, if offered, has no instructional title. [HIG: Progress indicators]
15. Offline or startup problems never show as an alert. Show cached data plus an unobtrusive label ("Offline – showing saved jobs"). [HIG: Alerts]

### 2.9 Alerts, sheets and modality

**Modality**
1. Use a modal only when there is a clear benefit: a focused, short, self-contained task. [HIG: Modality]
2. Only one modal at a time. Close a sheet before opening another. Never more than one alert. [HIG: Modality] [HIG: Sheets]
3. Every modal has a title naming its task and an obvious way out (a button, plus Esc on keyboards). [HIG: Modality]
4. Closing a modal that holds unsaved input asks first, with Save, Discard and Keep Editing. [HIG: Modality] [HIG: Sheets]
5. No nested navigation hierarchies inside a modal. [HIG: Modality]

**Alerts**
6. Alerts are for critical, actionable information only. They are never purely informational when an inline message would do, and never on page load. [HIG: Alerts]
7. No alert for common, undoable actions. Alert only for uncommon, irreversible ones. [HIG: Alerts] [HIG: Feedback]
8. An alert has a title (two lines at most, specific, never "Error"), optional brief text, and at most 3 buttons. [HIG: Alerts]
9. Button titles are one or two words that describe the result ("Delete Job", "Keep"). "OK" only in purely informational alerts. Never "Yes"/"No". The cancel button is always titled "Cancel". [HIG: Alerts]
10. The likely or default button goes on the trailing side (or at the top of a stack). Cancel goes on the leading side (or at the bottom). [HIG: Alerts]
11. The destructive (red) style marks a destructive button the person didn't deliberately choose. An alert with a destructive action always includes Cancel, and Cancel is never the default. [HIG: Alerts]
12. Alerts never scroll at the largest text size. [HIG: Alerts]
13. Use a warning icon only where unexpected data loss is possible. [HIG: Alerts]

**Action sheets**
14. Choices that follow an intentional action (for example closing a draft estimate) use an action sheet, not an alert or menu. [HIG: Action sheets]
15. At most 4 buttons including Cancel. Destructive options at the top, Cancel at the bottom. Short single-line title. [HIG: Action sheets]

**Sheets**
16. Sheets are for short tasks (for example New Customer). Long flows get a full screen. [HIG: Sheets]
17. In single-view sheets, Cancel goes on the leading edge of the top bar and Done (prominent) on the trailing edge. Done is always paired with Cancel or Back. Never show Cancel, Done and Back together. [HIG: Sheets]
18. Resizable sheets show a grabber (also operable by keyboard and screen reader) and support swipe-down to dismiss. [HIG: Sheets]

### 2.10 Forms

**Text fields and entering data**
1. Every field has a persistent visible label. A placeholder may add an example ("name@example.com") but never replaces the label. [HIG: Text fields] [HIG: Writing]
2. Field width roughly matches the expected input length. Fields stack vertically and are evenly spaced. [HIG: Text fields]
3. Tab and "next" order follows visual order. [HIG: Text fields]
4. Show the right keyboard: `type="tel"`, `type="email"`, `inputmode="numeric"` or `"decimal"`, and `autocomplete` tokens. [HIG: Text fields] [HIG: Entering data] **(translation)**
5. Don't ask for what can be inferred (city from ZIP, today's date as default). Prefill sensible defaults. [HIG: Entering data]
6. Offer choices (pickers, segmented controls, lists of recent customers) instead of typing wherever possible. [HIG: Entering data] [HIG: Text fields]
7. Validate as soon as possible: email on leaving the field; password rules before leaving the field. Errors appear next to the field. [HIG: Text fields] [HIG: Entering data] [HIG: Writing]
8. Money and numeric fields format as currency or number for the locale and accept digits only. [HIG: Text fields]
9. The Continue or Save button is unavailable until required fields are filled, and required fields are marked in text. [HIG: Entering data]
10. Password fields are masked, never prefilled, and allow password-manager autofill. [HIG: Entering data] [HIG: Text fields]
11. A text field with content has a Clear (×) button at its trailing end. [HIG: Text fields]
12. Paste is never blocked. [HIG: Entering data]

**Pickers**
13. Pickers are for medium-to-long lists that people can predict (makes, years, states). Short lists use a menu or segmented control. Very long lists use a searchable list. [HIG: Pickers]
14. Pickers open in context, below the field or as a bottom panel, never on a separate page. [HIG: Pickers]
15. Time pickers for drop-off and pick-up use 15-minute intervals. [HIG: Pickers]
16. Use native `<input type="date">` and `<select>` for the platform picker. [HIG: Pickers] **(translation)**

**Toggles**
17. A switch is for on/off state only, inside a list row whose text names the setting. [HIG: Toggles]
18. On and off differ by more than colour (fill plus knob position, or a checkmark). [HIG: Toggles]
19. Checkboxes are for multi-select. Radio buttons are for 2–5 mutually exclusive options; more than 5 uses a menu or picker. [HIG: Toggles]

**Segmented controls**
20. Five segments or fewer on a phone, equal width, all text or all icons, with noun labels ("Open", "Done", "Paid"). [HIG: Segmented controls]
21. A segmented control either selects or performs actions, never both. It switches closely related views, not app sections (that's the tab bar). [HIG: Segmented controls]

### 2.11 Lists and tables

1. Lists of jobs, customers and invoices are text rows. Use a grid only for photos. [HIG: Lists and tables]
2. Row text is short. Long content moves to a detail view. [HIG: Lists and tables]
3. A row that opens a detail view shows a trailing disclosure chevron. An info button reveals info only and never navigates. [HIG: Lists and tables]
4. Tapping a navigating row highlights it. Tapping an option row adds a checkmark. [HIG: Lists and tables]
5. Rows grow in height with text size and are never clipped. Where truncation is unavoidable, use a middle ellipsis for IDs and plates. [HIG: Lists and tables] [HIG: Typography]
6. Grouped style (section headers with space between groups) for settings and detail screens. [HIG: Lists and tables]
7. Column and section headings are nouns, with no ending punctuation. [HIG: Lists and tables]
8. Long lists show the most relevant items first, with a way to see more. [HIG: Lists and tables]
9. Swipe actions on rows always have an on-screen equivalent (an edit mode or a detail-screen button). [HIG: Lists and tables] [HIG: Accessibility]
10. Sortable tables re-sort in reverse when the active column heading is tapped again. [HIG: Lists and tables]

### 2.12 Motion and haptics

1. Every animation has a purpose (orientation, feedback or a state change). None is decoration. [HIG: Motion]
2. Motion never carries information on its own. [HIG: Motion]
3. Feedback animations are brief and precise. Site decision: 100–300 ms, ease-out. [HIG: Motion]
4. No custom animation on frequent interactions such as typing, row taps or tab switches. [HIG: Motion]
5. Animations never block input. People can act before an animation finishes. [HIG: Motion]
6. Motion follows the gesture: something that slides up dismisses down. [HIG: Motion]
7. `prefers-reduced-motion: reduce` swaps slides and scales for fades or no animation. [HIG: Accessibility] [HIG: Motion] **(translation)**
8. Animated icons are rare and must communicate a state (for example a spinner, or a checkmark draw on success). [HIG: SF Symbols]
9. Haptics: the web has no reliable haptics on iPhone, so every place where a native app would play a haptic gets matching visual feedback (a press state, a success checkmark or an error shake under no-reduced-motion). [HIG: Playing haptics] **(translation)**
10. If `navigator.vibrate` is used on Android, it is short, used only for discrete events, used consistently for the same meaning, and never the only feedback. [HIG: Playing haptics] **(translation)**

### 2.13 Writing and microcopy

1. Voice: plain, direct and friendly, like a family shop. Keep a word list (job, estimate, invoice, customer) and never use synonyms (not "ticket", "quote" and "bill" interchangeably). [HIG: Writing] [HIG: Branding]
2. Tone matches context: serious for errors and money, warm for confirmations. [HIG: Writing]
3. No jargon without definition (to customers say "repair estimate", not "supplement" or "R&I"). No idioms, and no humour in UI copy. [HIG: Writing] [HIG: Inclusion]
4. Buttons and links are verbs. Never use "Click here" or vague links; link text describes the destination. [HIG: Writing]
5. Say "tap", never "click", on phone-first copy. [HIG: Writing]
6. Capitalisation is one style per element type, applied everywhere. Site decision: buttons, tab labels, menu items and short alert titles use Title Case; body, helper text, errors and full-sentence alert titles use sentence case. Bebas headlines render uppercase by font design. [HIG: Writing] [HIG: Menus] [HIG: Alerts]
7. Drop articles in menu items ("View Invoice", not "View the Invoice"). [HIG: Menus]
8. Avoid "we" in errors. Use "Unable to load jobs", not "We're having trouble…". Use possessives sparingly ("Jobs", not "My Jobs"). [HIG: Writing]
9. Address people as "you". Never call them "the user" or "the customer" in their own UI. [HIG: Inclusion]
10. Error messages sit next to the problem, don't blame, say how to fix it, and have no "Oops". Example: "Enter a 10-digit phone number." [HIG: Writing]
11. Empty states say what to do next and include the button ("No jobs today. Add Job"). [HIG: Writing]
12. Multi-step flows use consistent step verbs: start with "Get Started", then "Next" or "Continue" throughout, and end with "Done". [HIG: Writing]
13. Settings labels say what the setting does when it is on. [HIG: Writing]
14. When directing someone to a setting or page, link to it directly. [HIG: Writing]
15. No gendered references ("they", "customer"). [HIG: Inclusion]

### 2.14 Images and icons

1. Icons are one consistent set: same stroke weight, detail level, perspective and size grid. [HIG: Icons]
2. Icon stroke weight matches adjacent text weight. [HIG: Icons] [HIG: SF Symbols]
3. Icons are inline SVG (vector), with `currentColor` so they follow light, dark and contrast settings. [HIG: Icons] [HIG: SF Symbols] **(translation)**
4. Outline icons go in toolbars, lists and next to text. Filled icons go in the tab bar and for selected state. [HIG: SF Symbols]
5. Common actions use the HIG's standard metaphors: Add = plus, Delete = trash, Share = square-with-up-arrow, Search = magnifying glass, More = ellipsis, Done = checkmark, Cancel/Close = ×, Edit/Rename = pencil, Compose = square-and-pencil, Filter = three decreasing lines, Undo = curved back arrow, Calendar = calendar, Account = person in circle, Attach = paperclip, Print = printer. [HIG: Icons]
6. SF Symbols carry license terms, including a ban on use in logos, app icons and trademarked use. Check the license before using SF Symbol artwork on the web. Otherwise use an open-licence set drawn in the same style. [HIG: SF Symbols] **(translation)**
7. Icons are optically centred: pad asymmetric glyphs. [HIG: Icons]
8. No text inside icons unless essential. No replicas of Apple hardware. [HIG: Icons]
9. People are depicted with gender-neutral figures. [HIG: Icons] [HIG: Inclusion]
10. Raster images ship at 2× and 3× via `srcset`. Photos use JPEG (or modern formats). Flat art uses SVG. [HIG: Images] **(translation)**
11. Images are tested on real phones for pixelation and cropping. [HIG: Images]
12. Shop photos show real, relatable cars and people, not stock luxury imagery. [HIG: Inclusion]
13. Never flip logos or photos. [HIG: Right to left]

### 2.15 Onboarding, launching and accounts

**Launching (portal PWA)**
1. The app shows usable content within a couple of seconds of opening. [HIG: Launching]
2. The launch or splash state matches the first screen's background colour (manifest `background_color` equals the app background), with no text and no advertising. [HIG: Launching] [HIG: Branding] **(translation)**
3. On reopen, restore the last tab, screen and scroll position. [HIG: Launching]
4. Respect the current orientation and appearance at launch. [HIG: Launching]

**Onboarding**
5. No mandatory tour. Teach with short in-context tips placed next to the feature, shown once and findable again in Settings or Help. [HIG: Onboarding]
6. Postpone setup. Defaults work out of the box. [HIG: Onboarding]
7. Onboarding never teaches how to use the phone itself. [HIG: Onboarding]

**Accounts and sign-in**
8. The homepage requires no account for anything. [HIG: Managing accounts]
9. The portal sign-in screen states in one sentence what the portal is for. [HIG: Managing accounts]
10. The sign-in button names its method ("Sign In with Email Link", "Sign In with Passkey"), never just "Sign In". Only methods available on this device are mentioned. [HIG: Managing accounts]
11. Prefer passkeys or a magic link over passwords. If passwords are used, add two-factor authentication. Never say "passcode". [HIG: Managing accounts] [HIG: Privacy]
12. Stay signed in on Papa's phone. Don't make him sign in again on every launch. [HIG: Managing accounts] (delay sign-in; restore state)
13. If accounts can be created in the app, they can be deleted in the app, not just deactivated. [HIG: Managing accounts]

### 2.16 Privacy

1. Collect only fields a job needs. Every optional field is marked optional. [HIG: Privacy] [HIG: Design principles]
2. Request device permissions (camera for damage photos, location, notifications) only at the moment of use, never on load. [HIG: Privacy]
3. Each permission request is preceded by context that says why, in one active, specific sentence in sentence case ending with a period (for example "Photos you take are attached to this job."). [HIG: Privacy]
4. A pre-permission explainer screen, if used, has exactly one button ("Continue"), and that button triggers the browser prompt. No "Allow" wording and no incentives. [HIG: Privacy]
5. The homepage "directions" action opens Maps with the shop address. It does not request the visitor's geolocation. [HIG: Privacy]
6. No third-party tracking on the portal. Analytics on the homepage, if any, are disclosed. [HIG: Privacy]
7. Auth tokens rely on Supabase's session handling. No passwords or customer secrets are stored in plain text in `localStorage`. [HIG: Privacy]
8. The portal never assumes who is signed in on a shared device. Sign Out is reachable. [HIG: Privacy]
9. Search history is clearable. [HIG: Searching]

### 2.17 Undo and destructive actions

1. Prefer undo over confirmation for routine destructive actions (archive a job, remove a line item): act immediately, then offer "Undo". [HIG: Alerts] [HIG: Feedback] [HIG: Design principles]
2. Confirm only uncommon, irreversible actions (delete a customer with history, void a sent invoice). [HIG: Alerts]
3. The Undo control describes what it undoes ("Undo Delete Line Item") and stays until the next action or explicit dismissal, not a short timer. [HIG: Undo and redo] [HIG: Accessibility]
4. After undo, scroll to and highlight the restored item. [HIG: Undo and redo]
5. Multiple undos are supported within a session or editing context where feasible. [HIG: Undo and redo]
6. Dedicated undo buttons, if any, use the standard curved-arrow icon and live in a toolbar. [HIG: Undo and redo]
7. Destructive buttons are styled destructive (red), are never the primary or default button, and always sit beside a Cancel. [HIG: Buttons] [HIG: Alerts] [HIG: Action sheets]
8. Edits autosave as drafts. Papa never loses an estimate because he didn't tap Save. [HIG: File management]
9. Cancelling a modal or flow with unsaved input asks first. [HIG: Modality]

### 2.18 Branding

1. Rust (the accent) is used only for primary actions, selected tab and status badges, not for every control. [HIG: Branding] [HIG: Color]
2. Brand colour is expressed mainly in the content layer (hero, section backgrounds, photos), where controls sit above it. [HIG: Branding]
3. Bebas Neue is for headlines and subheads. System or Work Sans is for body and captions. [HIG: Branding]
4. Components look and behave like standard iOS ones. Brand styling never changes their size, placement or behaviour. [HIG: Branding]
5. Branding defers to content: no screen space spent only on a logo in the portal. [HIG: Branding]
6. The logo appears in the homepage header (context for a first visit) and on the portal sign-in screen, and nowhere else in the portal. [HIG: Branding]
7. No branded launch screen. Branding may appear on a welcome or sign-in screen. [HIG: Branding] [HIG: Launching]
8. No Apple trademarks, Apple product images or Apple logos anywhere. [HIG: Branding] [HIG: Icons]
9. Brand voice is used in all copy, within the plain-language rules of 2.13. [HIG: Branding]

### 2.19 Inclusion

1. Copy is plain, direct and respectful, readable by someone with basic schooling. [HIG: Inclusion]
2. Forms don't ask for gender or title. [HIG: Inclusion]
3. Photos of people (staff, customers) show a range of ages and backgrounds that reflect KC. [HIG: Inclusion]
4. No assumptions about family, car ownership or insurance situation in copy ("If you have insurance…" rather than "Your insurer…"). [HIG: Inclusion]
5. Colour meanings are checked for unintended connotations. [HIG: Inclusion] [HIG: Color]
6. Locale formatting (dates, currency, phone numbers) uses `Intl` APIs. Digits in phone numbers are never reordered. [HIG: Inclusion] [HIG: Right to left] **(translation)**
7. Layout uses logical CSS properties (`margin-inline-start`) so it could mirror for a right-to-left language. [HIG: Right to left] **(translation)**

---

## 3. Web translation notes

All of this section is **(translation)**: how each native concept maps onto HTML and CSS.

| Native (HIG) concept | Web implementation |
|---|---|
| Point (pt) | 1 pt ≈ 1 CSS px on iPhone Safari at default zoom. Use the HIG pt numbers as CSS px, expressed in rem (17 pt → `1.0625rem` at 16 px root; 11 pt → `0.6875rem`; 44 pt → `2.75rem`). |
| Dynamic Type | Sizes in `rem` or `em`. Don't set `html { font-size: … px }`. On iOS Safari, `html { font: -apple-system-body; }` makes the root size follow the iOS Text Size setting. Then set `font-family` separately to keep the brand font. Set `-webkit-text-size-adjust: 100%` (not `none`). Test with Safari's "aA" text size at 200%. |
| Larger accessibility sizes | Layout uses `flex-wrap` and `min-height`, never a fixed `height`, on rows and buttons. Switch side-by-side items to stacked with a container query when the text gets too wide. |
| SF Pro / system font | `font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;` gives SF Pro on Apple devices with no download. Never self-host SF fonts (the HIG says don't embed them). |
| Brand fonts | Bebas Neue for display, `font-display: swap`, with a system fallback. Work Sans 400/500/600 only. |
| Text styles | A token scale: `--text-large-title`, `--text-title1` … `--text-caption2` with paired line-heights and weights. Components use only these. |
| Bold Text setting | No reliable web signal. Use ≥400 weights and meet contrast at regular weight. |
| Semantic and dynamic colours | CSS custom properties by role, redefined under `@media (prefers-color-scheme: dark)` and `@media (prefers-contrast: more)`. Set `color-scheme: light dark` so native controls match. |
| Increase Contrast | `@media (prefers-contrast: more)`: stronger text colours, solid instead of translucent bars, visible borders on controls. |
| Reduce Transparency | `@media (prefers-reduced-transparency: reduce)` (limited browser support): remove `backdrop-filter`, use opaque backgrounds. Make sure the opaque fallback is also the default where the feature is unsupported. |
| Reduce Motion | `@media (prefers-reduced-motion: reduce)`: replace transforms with opacity fades, disable smooth scrolling, autoplay and parallax. |
| Dark Mode base and elevated | `--bg` (base) versus `--bg-elevated` for sheets and popovers in dark mode. |
| Liquid Glass / materials / vibrancy | `backdrop-filter: blur(20px) saturate(180%)` over a semi-transparent role colour, on the control layer only. "Clear" variant: lower opacity, plus a `rgba(0,0,0,.35)` dimming layer over bright images. Scroll-edge effect: a `mask-image` gradient or a gradient overlay at the bar edge. |
| Safe areas | `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, then `padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)` on fixed bars and full-bleed sections. |
| Size classes | Media or container queries on width and height. Never user-agent checks. Suggested compact/regular split at 600 px wide (site value). |
| Hit regions | `min-width: 44px; min-height: 44px` on all `a`, `button`, `input`, `[role=button]`. Small icons get padding or a `::before` hit area. |
| Press state | `:active` styles (`opacity: .6` or a darker fill), plus `:focus-visible` rings. Add `touchstart` passive listeners or `cursor:pointer` where iOS needs them for `:active`. |
| Tab bar | A fixed `<nav>` at the bottom, `aria-label="Main"`, links with `aria-current="page"`, padded by `env(safe-area-inset-bottom)`. |
| Navigation bar / back | A `<header>` with a back `<button aria-label="Back">` (chevron SVG), an `<h1>` title, and a trailing action. Back calls `history.back()` where there is in-app history, otherwise it goes to the parent route. |
| Large title collapse | `position: sticky` header. An IntersectionObserver on the large `<h1>` toggles a compact inline title. |
| Sheets | `<dialog>` with `showModal()`, slid up from the bottom on phones. Esc and a Cancel button close it. A grabber is a real `<button aria-label="Resize">`. Focus is trapped inside and returned on close. |
| Alerts | `<dialog role="alertdialog">` with `aria-labelledby` and `aria-describedby`. Never `window.alert()` for anything with choices. |
| Action sheets | `<dialog>` anchored to the bottom with stacked buttons, destructive at the top and Cancel at the bottom. |
| Menus | `<button aria-haspopup="menu">` with a popover (`popover` attribute) list. |
| Pickers | Native `<select>` and `<input type="date|time" step="900">`, which open the iOS wheel or calendar. |
| Switch | `<input type="checkbox" role="switch">` styled as a switch, with its label in the row. |
| Segmented control | A radio group (`role="radiogroup"`) styled as segments, or `role="tablist"` when it switches views. |
| Keyboard types | `type="tel|email|url|search"`, `inputmode="numeric|decimal"`, `autocomplete="name|tel|email|street-address|postal-code|one-time-code|current-password|username webauthn"`, `enterkeyhint="next|done|search"`. |
| Number formatter | `Intl.NumberFormat('en-US', {style:'currency', currency:'USD'})` and `Intl.DateTimeFormat`. |
| Haptics | None on iPhone web. Use visual feedback (press state, checkmark, colour plus icon). `navigator.vibrate` is Android-only, optional, and never the only signal. |
| SF Symbols | Inline SVG icons drawn in a matching style, `width/height: 1em` to scale with text, `stroke-width` matched to text weight, `fill`/`stroke: currentColor`, `aria-hidden="true"` when a text label is present. Check the SF Symbols license before using Apple's artwork. |
| Asset scale factors | `srcset="photo.jpg 1x, photo@2x.jpg 2x, photo@3x.jpg 3x"` or width descriptors with `sizes`. `loading="lazy"` below the fold. |
| Launch screen | The PWA manifest's `background_color` and `theme_color` match the first screen. iOS `apple-touch-startup-image` (if used) is a plain colour or a near-copy of the first screen. |
| State restoration | Persist the last route and scroll position in `localStorage` (wrapped in try/catch) and restore on start. |
| Autosave | Debounced save of drafts (local first, then Supabase), with a "Saved" status label in place of a Save-only flow. |
| Offline | A service worker serves cached shell and data, with an inline "Offline" label. Never an alert. |
| Undo | A non-modal bar (`role="status"`) with an "Undo …" button, persisting until the next action or dismissal. |
| Web views (external links) | Links leaving the portal open in the system browser (`target="_blank" rel="noopener"`). The portal never acts as a browser. |
| Full screen (photo viewer) | A full-viewport overlay with a visible Close button, toggled controls on tap, and Esc to exit. People always choose when to exit. |
| Right to left | Logical properties (`inline-start`/`inline-end`), `dir` on `<html>`. Don't flip the logo or photos. |
| Voice Control and keyboard | Visible labels equal accessible names. All controls are real `<button>`/`<a>`. No `div` click handlers. |

---

## 4. Audit checklist

Run each item on a real iPhone (Safari, plus the installed PWA for the portal) and in a desktop browser at 320 px width. An item passes only if it is true everywhere it applies.

### Homepage

- [ ] A "Call" button (`tel:` link) is visible in the first viewport at 375×667 without scrolling.
- [ ] The call button is the only filled-accent (rust) button in the hero. At most two prominent buttons on the whole viewport.
- [ ] Address and hours are visible within one scroll of the top, as text (not only inside an image or map).
- [ ] "Get Directions" opens Maps and does not trigger a geolocation prompt.
- [ ] No permission prompt, pop-up, alert or modal appears on load or scroll.
- [ ] No autoplaying video or audio. If video exists, it has visible play/pause controls.
- [ ] The logo appears once in the header and is not repeated as decoration in other sections.
- [ ] Headlines use Bebas Neue at ≥28 px. All other text is Work Sans or system, with no other families in computed styles.
- [ ] Body paragraphs compute to ≥17 px and line-height ≥1.4.
- [ ] Every link and button label is a verb or describes its destination. No "Click here" or "Learn more" without an object.
- [ ] Phone number and address text can be selected and copied.
- [ ] All photos have meaningful `alt`. Decorative images have `alt=""`.
- [ ] Photos are served with 2×/3× sources and look sharp on a 3× iPhone.
- [ ] Page is fully usable with the hero background images disabled (text never depends on the photo for contrast).
- [ ] Copy uses "you", has no unexplained trade jargon, and no humour or idioms.
- [ ] A contact form (if present) asks only name, phone and a message, with optional fields marked "Optional".

### Portal

- [ ] Opens to the last-used tab and screen after being closed and reopened.
- [ ] Shows cached content or skeletons within 2 s of launch. Never a blank white screen.
- [ ] Launch splash colour equals the first screen's background colour. No text on the splash beyond what the platform adds.
- [ ] Bottom tab bar is present on every top-level screen, has ≤5 tabs, each with an icon and a one-word label, and selected state shown by more than colour (filled icon plus label weight or colour).
- [ ] No tab is ever hidden or disabled. Empty tabs show an explanation plus an action button.
- [ ] The tab bar is hidden only while a modal covers it.
- [ ] Tab bar and fixed header clear the home indicator and Dynamic Island (inspect on a notched iPhone in standalone mode).
- [ ] Every screen title is under 15 characters and is not the app name.
- [ ] Back is a chevron with no visible "Back" text, its accessible name is "Back", and it is in the same position on every screen.
- [ ] Each screen has at most one prominent (filled) action, placed on the trailing side of the top bar or as a full-width bottom button.
- [ ] Sheets: Cancel on the leading edge, Done on the trailing edge. Never Cancel, Done and Back at once. Esc closes. Swipe-down closes.
- [ ] Closing a sheet or flow with unsaved input shows an action sheet (Save / Discard / Keep Editing, Cancel at the bottom). Closing without input shows nothing.
- [ ] Never two sheets or two alerts visible at the same time.
- [ ] Alerts have ≤3 buttons, a specific title of ≤2 lines, a cancel button titled exactly "Cancel", and no "OK" unless purely informational. No "Yes"/"No".
- [ ] Deleting a line item or archiving a job happens immediately and shows an "Undo …" bar that does not disappear on a timer.
- [ ] Deleting a customer or voiding an invoice shows a confirmation with a red destructive button that is not the default, plus Cancel.
- [ ] Draft estimates survive closing the app mid-edit (reopen and the draft is there).
- [ ] Save/Send buttons show a spinner and "Saving…"/"Sending…" while working, and cannot be double-submitted.
- [ ] Photo uploads show a determinate progress bar with "Uploading n of m" and a Cancel button.
- [ ] Going offline shows an inline label and cached data, not an alert.
- [ ] Each form field has a visible label (not only a placeholder) and the correct keyboard (tel, email, numeric, decimal).
- [ ] Email is validated on leaving the field. Errors appear directly under the field, in text plus an icon, and say how to fix the problem.
- [ ] Money fields display as `$1,234.56` and reject letters.
- [ ] Save/Continue is unavailable until required fields are filled, and required fields are labelled in text.
- [ ] Time pickers use 15-minute steps. Date fields use the native date picker.
- [ ] Switches appear only in list rows. Every on/off control shows state by shape or position, not colour alone.
- [ ] Segmented controls have ≤5 equal-width segments with noun labels, all text or all icons.
- [ ] List rows that open details show a trailing chevron. Rows grow with text size, with no clipped text at 200%.
- [ ] Swipe actions on rows also exist as visible buttons somewhere reachable.
- [ ] Search is in one place, shows its scope in the placeholder, and history can be cleared.
- [ ] Camera access is requested only when Papa taps "Add Photo", with a one-sentence reason shown first.
- [ ] Sign-in button names its method (for example "Sign In with Email Link"). No "passcode" wording. Password fields (if any) are never prefilled and allow autofill.
- [ ] Session persists across app relaunches. Sign Out is reachable from Settings.
- [ ] Logo appears only on the sign-in screen.
- [ ] Charts (if any) have a text headline summary and accessible labelled values.
- [ ] Tips (if any) appear next to the feature they describe, once, and can be found again in Settings or Help.

### Both

- [ ] At 320 px width: no horizontal scroll, no overlapping or clipped text.
- [ ] At 200% text size (iOS Safari "aA" or browser zoom): all content and functions are available, nothing important is truncated, and side-by-side items stack.
- [ ] All font sizes are declared in rem or em. Nothing computes below 11 px.
- [ ] No font weight below 400 is used.
- [ ] At most two web-font families load (Bebas Neue and Work Sans). Network panel shows no others.
- [ ] Every interactive element measures ≥44×44 px (DevTools box model, including padding). None below 28×28 px.
- [ ] Bordered controls have ≥12 px between them. Borderless text links and bare icons have ≥24 px clear space from neighbouring targets, or are in separate list rows.
- [ ] Every custom button shows a visible change while pressed and a visible focus ring under keyboard focus.
- [ ] Text contrast: ≥4.5:1 for text ≤17 px, ≥3:1 for text ≥18 px or bold. Checked with a contrast tool in light and dark.
- [ ] Rust `#F54503` is never used as text colour on cream, white or navy below 18 px (see section 5).
- [ ] Rust is used only on interactive or primary elements and status badges, never on static decorative text.
- [ ] No state, error or category is shown by colour alone (check in grayscale).
- [ ] With OS dark mode on, the page switches appearance automatically and no in-app theme toggle exists.
- [ ] With `prefers-contrast: more` emulated, text and control borders get stronger.
- [ ] With `prefers-reduced-motion: reduce` emulated, no element slides, scales, zooms or parallaxes. Fades only.
- [ ] With `prefers-reduced-transparency` emulated (where supported), bars become opaque. Bars are legible over the busiest photo either way.
- [ ] Translucent blur appears only on the header, tab bar and toolbars, never on content cards.
- [ ] No animation lasts longer than 300 ms (excluding progress indicators), and none blocks input.
- [ ] Nothing that carries information auto-dismisses on a timer.
- [ ] Full keyboard pass: every control is reachable by Tab in visual order, operable with Enter or Space, and Esc closes any overlay.
- [ ] Every icon-only control has an accessible name (check the accessibility tree). Every visible label matches its accessible name.
- [ ] Icons come from one set with consistent stroke weight. Standard actions use the standard metaphors (trash, plus, magnifying glass, ellipsis, ×, checkmark, pencil, share).
- [ ] No Apple logos, Apple product images or SF Symbol artwork used in a logo.
- [ ] Capitalisation: all buttons, tab labels and menu items in Title Case; all helper text and errors in sentence case. No exceptions on the page.
- [ ] No "we" in error messages, no "Oops", no "Error" alone as a title, and no "click" in touch copy.
- [ ] Content sits within the safe areas in portrait and landscape on a notched iPhone.
- [ ] External links open in the system browser.

---

## 5. Conflicts with brand

**What the HIG says about branding** [HIG: Branding]: use the accent colour judiciously, for primary actions and status, and move brand colour into the content layer. A custom font is fine if it stays legible and supports accessibility, ideally for headlines with system fonts for body and captions. Express the brand with familiar components whose size, placement and behaviour stay standard. Branding defers to content. Don't repeat the logo. The launch screen is not a branding opportunity. Brand voice belongs in the copy.

### 5.1 Custom fonts versus system text
- **Tension:** The HIG prefers system fonts (designed for small-size legibility and with automatic Dynamic Type and Bold Text support) and minimal typefaces [HIG: Typography] [HIG: Labels]. The brand uses Bebas Neue and Work Sans. The CSS also loads IBM Plex Mono and Georgia.
- **HIG allowance:** custom headline font plus system body is explicitly endorsed [HIG: Branding].
- **Resolution:**
  - Bebas Neue: headlines ≥28 px only. Never body, form labels or portal buttons. It is condensed and all-caps, which reads poorly at small sizes.
  - Homepage body: Work Sans 400/500 at ≥17 px, sized in rem so it scales.
  - Portal: system font stack for all UI text (lists, forms, buttons, tab labels). Bebas Neue only for the large title on top-level screens. This maximises legibility for Papa and matches iOS.
  - Remove IBM Plex Mono and Georgia from the UI (two families maximum).

### 5.2 Rust orange contrast
Measured WCAG ratios:

| Pair | Ratio | Allowed use (per [HIG: Accessibility] thresholds) |
|---|---|---|
| Rust `#F54503` text on white | 3.66:1 | Only ≥18 px or bold |
| Rust text on cream `#f5eee2` | 3.18:1 | Only ≥18 px or bold |
| Rust text on navy `#0f2740` | 4.14:1 | Only ≥18 px or bold |
| Rust text on ink `#0d1c2a` | 4.71:1 | Any size (below the 7:1 aim) |
| White text on rust fill | 3.66:1 | Only bold or ≥18 px labels |
| Ink `#0d1c2a` text on rust fill | 4.71:1 | Any size |
| Darkened rust `#C83802` on cream / white | 4.53:1 / 5.22:1 | Any size |
| White text on `#C83802` | 5.22:1 | Any size |
| Amber `#e8bf57` on cream | 1.51:1 | Never for text or icons |
| Muted `#8fa0b6` on cream | 2.31:1 | Never for text. Fine on navy (5.69:1) |
| Cream on navy | 13.15:1 | Any size (meets 7:1) |
| Amber on navy | 8.68:1 | Any size (meets 7:1) |

- **Tension:** The HIG table allows 3:1 for bold text [HIG: Accessibility], but [HIG: Dark mode] asks for no lower than 4.5:1 and 7:1 for custom colours.
- **Resolution:**
  - Primary button: rust fill with a **bold white label at ≥18 px** is acceptable under the table. The preferred option is the darkened rust `#C83802` fill with white text (5.22:1) as `--accent` in light mode, keeping `#F54503` for large surfaces and illustrations.
  - Rust as link or text colour: in light mode use `#C83802`. On navy or ink, use `#F54503` only for ≥18 px or bold text, otherwise cream or amber.
  - Provide a `prefers-contrast: more` accent that reaches ≥7:1 against its background.
  - Amber is a dark-mode accent and decoration colour only. It never appears on cream.

### 5.3 Rust versus destructive red
- **Tension:** Rust is close to red. The HIG gives destructive buttons the system red [HIG: Buttons] and says one colour must not mean two things [HIG: Color].
- **Resolution:** Rust means "primary". Destructive buttons use a clearly different red, always with a trash icon and an explicit verb ("Delete Customer"), and are styled as red text on a neutral background, never a filled rust-like button. Error messages use the error red plus an icon. Never rust.

### 5.4 Brand colour everywhere versus accent used sparingly
- **Tension:** A strong brand invites rust on headers, icons, borders and bars. The HIG says apply the accent judiciously, keep toolbars and tab bars monochrome over colourful content, and don't tint the backgrounds of several controls [HIG: Branding] [HIG: Color] [HIG: Toolbars].
- **Resolution:** Navy, cream and photography carry the brand in the content layer. Rust appears on one primary action per view, the selected tab icon and status badges. Bars and their icons are neutral.

### 5.5 Dark navy identity versus following the system appearance
- **Tension:** The brand reads as dark navy. The HIG says respect the system appearance, offer no app-specific toggle, and use a permanently dark interface only in rare, media-viewing cases [HIG: Dark mode].
- **Resolution:** Both pages support light and dark through `prefers-color-scheme`. Light mode uses cream backgrounds with navy hero and feature sections (navy as content-layer brand colour). Dark mode uses ink/navy backgrounds with elevated navy surfaces. No toggle.

### 5.6 Logo and brand presence
- **Tension:** Owners like the logo on every screen. The HIG says resist repeating the logo, don't title screens with the app name, and don't brand the launch screen [HIG: Branding] [HIG: Toolbars] [HIG: Launching].
- **Resolution:** Logo in the homepage header and on the portal sign-in screen only. Portal titles name the screen ("Jobs", "Invoice 1042"). The PWA splash is a plain background colour. The platform's automatic icon and name on the splash are acceptable.

### 5.7 Folksy brand voice versus plain language
- **Tension:** "Family shop since 1975" invites colloquial, joking copy. The HIG says use the brand's voice [HIG: Branding] but avoid idioms, humour, jargon and insincere interjections [HIG: Inclusion] [HIG: Writing].
- **Resolution:** Warmth comes through plain words and the history (the year, the family, KC), not jokes or slang. UI strings (buttons, errors, alerts) stay neutral and literal. Marketing paragraphs on the homepage may be warmer, but use no idioms.

### 5.8 Audience-driven exceptions (not brand, recorded for reviewers)
- **"Back" text label:** The HIG says use the standard chevron without a "Back" label [HIG: Toolbars]. Follow the HIG. Back must have an accessible name, a ≥44 px target and a fixed position, so Papa learns it once.
- **Disabled Continue until fields are complete** [HIG: Entering data]: follow it, and also label required fields in text so it's clear why the button is unavailable.
- **Confirm twice for hard-to-recover actions** comes from the HIG's Assistive Access guidance [HIG: Accessibility]. Apply it in the portal only to irreversible actions. Everything else uses undo (2.17), so Papa isn't buried in confirmations.
