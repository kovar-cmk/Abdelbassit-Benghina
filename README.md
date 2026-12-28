# Abdelbasset Benghina, portfolio

Plain HTML, CSS and JavaScript. No libraries, and no build step is required.

## Put it online
1. Upload everything in this folder to your GitHub repository, keeping the folders.
2. In the repository, open Settings, Pages, and publish the main branch.
   Cloudflare Pages and Netlify also work if they are connected to that repository.

To see it on your computer, double-click `index.html`, or run `npm run dev` and open http://localhost:3000
`npm run build` copies the website into a `dist` folder. It is optional: GitHub Pages can use this folder as it is.
(That view uses `data/content.js`, a copy of the first content. Changes you publish later show on the website.)

## Editing the site
The editor is a separate page that the website does not link to. `npm run dev` prints its local address.

- First sign-in on a browser: paste a GitHub token and choose a password. The token is encrypted with
  the password and stays in that browser. After that, only the password is needed.
- Token: GitHub, Settings, Developer settings, Fine-grained tokens. Only this repository, with Contents
  set to Read and write. Never put it in a file or share it.
- The editor also works from your computer when its folder is not uploaded. `npm run build` leaves it out.
- Changes stay in your browser as a draft until you publish. Anyone who reads a public repository can
  find the text of published drafts.
- The interactive demos are not in the menu. Visitors reach them by typing `play` in the terminal.
- The PDF resume is a separate file: upload a new one under Profile when it changes.

## Files
- `data/content.json`: all the text. The editor changes this file.
- `index.html`, `style.css`, `main.js`: pages, looks, labs. The SOC alerts and network lab are in `main.js`.
- `shared.js`: helpers and the contact form key. `rack.js`: the 3D rack.
