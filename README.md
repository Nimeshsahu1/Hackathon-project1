# ScholarGuide AI — Reference-inspired frontend

A responsive static frontend redesigned to follow the supplied reference video: clean white workspace, blue primary actions, fixed desktop sidebar, compact top bar, dashboard cards, filterable scholarship discovery, eligibility review, scholarship detail pages, assistant demo, application tracker, document checklist, saved scholarships, student profile and settings.

## Run
Open `index.html` in a modern browser. No build step or package installation is required.

## Folder structure
- Root: individual `.html` pages
- `CSS/`: shared styles, theme, brand, icons, animations and responsive rules
- `JavaScript/`: shared app rendering and feature modules
- `Assets/`: existing SVG icons and illustrations

## Demo limitations
- `JavaScript/data.js` contains demonstration scholarship records. They are not verified active listings. Confirm every scheme detail with the official provider before using it.
- Login is a local browser demo, not secure authentication.
- Profile, saved items, checklist and application tracker data are stored in browser `localStorage`.
- AI Assistant uses local example responses; it is not connected to an AI API. A real integration requires a backend that protects API credentials.
- This project does not submit scholarship applications or upload documents.
