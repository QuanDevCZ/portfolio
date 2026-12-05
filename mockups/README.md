# Project mockups

Five studio styles for project covers, rendered with Three.js in headless Chrome. No installs.
Style reference: the "Selected work" covers on biofolio-template.framer.website (dark studio, one hard light).

| Style | Look | Best for |
|---|---|---|
| 1 | Print standing in a dark room under one spotlight beam | Websites with a strong hero image (Sauna Asia) |
| 2 | Phone on a round wooden plinth, black void, warm rim light | Phone apps (ticket tracker) |
| 3 | Laptop tilted on a glossy coloured ring (`accent=`) | Dashboards and tools, one brand colour |
| 4 | Laptop on a dark hardware block, grey studio | Games and "techy" projects (Night Racer) |
| 5 | Three floating phones with soft shadows | Showing several screens of one app |

Rendered covers are in `out/`. Phone and desktop screenshots of the ticket tracker (demo data) are in `screens/`.

## Render a new one

```
node mockups/tools/static.mjs . 4392
node mockups/tools/render.mjs mockups/out/my-project.jpg "style=3&accent=%2300c2a8&screen=../assets/projects/x.jpg"
```

Params: `style` 1-5, `screen` (desktop shot), `phone` (comma-separated phone shots), `accent`, `w`, `h`.
Edit lights, camera and materials per style in `studio.html` (`styles` object).
