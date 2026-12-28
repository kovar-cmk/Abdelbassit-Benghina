# Abdelbasset Benghina, portfolio

Plain HTML, CSS and JavaScript. No libraries, and no build step is required.

## Put it online
1. Upload everything in this folder to your GitHub repository, keeping the folders.
2. In the repository, open Settings, Pages, and publish the main branch.
   Cloudflare Pages and Netlify also work if they are connected to that repository.

To see it on your computer, double-click `index.html`, or run `npm run dev` and open http://localhost:3000
`npm run build` copies the website into a `dist` folder. It is optional: GitHub Pages can use this folder as it is.
(That view uses `data/content.js`, a copy of the first content. Changes you publish later show on the website.)

## Admin panel
Open `your-site/#admin`. It edits posts, certifications, projects, labs, companies and testimonials,
experience, education, skills, CTF challenges, key numbers and your profile.

- Drafts are not shown on the site, but anyone who reads your public repository can find their text.
- The interactive demos are not in the menu. Visitors reach them by typing `play` in the terminal.

- Changes stay in your browser as a draft until you publish. "Preview the site" shows them only to you.
- Publishing needs a GitHub token. On GitHub: Settings, Developer settings, Personal access tokens,
  Fine-grained tokens. Give it access to this repository only, with Contents set to Read and write.
- The panel has no password because the token is the key. Never put the token in a file or share it.
- The PDF resume is a separate file: upload a new one under Profile when it changes.

## Files
- `data/content.json`: all the text. The admin panel edits this file.
- `index.html`, `style.css`, `main.js`: pages, looks, labs. The SOC alerts and network lab are in `main.js`.
- `rack.js`: the 3D rack. `admin.js`, `admin.css`: the admin panel.
