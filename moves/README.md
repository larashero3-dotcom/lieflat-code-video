# Selected public moves

These are existing mechanisms from the full package. Each receives t0, theme and content props. The skeleton supplies structure; a move fills one slot. Build the theme from the user's product. Demo colors, names and content are illustrative.

The initializer copies these modules and the shared _shared.tsx/theme.ts into src/moves. _shared.tsx handles clocks, font readiness and common surfaces. theme.ts defines the theme contract and example palettes. Google Fonts require network access at render time.

For anchors and camera behavior see ../skeleton/README.md. These three moves do not export named transition anchors; provide rectangles in film.config.tsx when using carry/shrink/push.

## The moves

Timing is in frames at 30 fps. Use for = the job the move does. **Don't copy** = what made the source
recognisable; the defaults already avoid it, so don't re-add it.

### Hooks and type as the lead actor
| move · component · dur | mechanism | measured timing | content props | use for | don't copy |
|---|---|---|---|---|---|
| `icon-replaces-letter` · IconReplacesLetter · 72 | first word fills the frame out of focus, then snaps back to the line where a live icon has taken one letter's slot | big word 0–8 f; snap 4 f; icon in 6 f; push 1→1.07 | text, word, letter, icon (progress/pulse/spark/toggle), renderIcon, size | a benefit line with one live detail | glossy blue stopwatch, sky gradient |

### Showing the product (UI as fragments)
| move · component · dur | mechanism | measured timing | content props | use for | don't copy |
|---|---|---|---|---|---|
| `checklist-narration` · ChecklistNarration · 236 | assets burst from behind a title and settle to a grid; a checklist narrates the work (shimmer, tick, scroll) while the grid changes kind at each step | burst ~0.9 f stagger; 50 f per step; shimmer every 15 f; tick snappy; scroll heavy; columns 4 f apart | title, steps[], swatches[] | "the AI is doing several things" | lifestyle photography, oxblood palette, "Brand kit" |
| `carried-key-window-swap` · CarriedKeyWindowSwap · 210 | copy → the value shrinks into a chip that rides the cursor through a 3D window swap and is pasted as an inline token | shrink 12 f; swing 14 f (out 0→−60°, in 50°→0); paste 8 f; result lines 8 f apart | sourceTitle, sourceNote, value, chip, nav[], destTitle, command, result[] | copy/paste or hand-off between two surfaces | black terminal with a lime prompt, traffic lights |

### Proof (numbers are hero shots)
| move · component · dur | mechanism | measured timing | content props | use for | don't copy |
|---|---|---|---|---|---|


Other moves and their preview gallery remain in the full package.
