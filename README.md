<div align="center">

<img src="./assets/banner.svg" alt="atikurrahman.site: portfolio of Atikur Rahman" width="100%">

**Exploring Computer Science, Problem Solving, AI & Innovative Technology**

[![Live Site](https://img.shields.io/badge/Live_Site-visit-0ea5e9?style=for-the-badge&logo=vercel&logoColor=white)](https://atikurrahmansite.vercel.app)

![React](https://img.shields.io/badge/React_19-20232a?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_8-646cff?style=flat-square&logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_4-0f172a?style=flat-square&logo=tailwindcss)
![Firebase](https://img.shields.io/badge/Firebase-ffca28?style=flat-square&logo=firebase&logoColor=black)

[Features](#-features) · [What’s New](#-whats-new) · [Architecture](#-architecture) · [Run Locally](#-run-locally)

</div>

---

<img src="./assets/pipeline.svg" alt="Learn, code, build, connect" width="100%">

## 👋 About

The personal portfolio of **Atikur Rahman**, a Computer Science and Engineering student at Daffodil International University. It is also a small content system: notes, robotics projects, achievements and the resume are managed from the site itself.

## ✨ Features

| Section | What it does |
|---|---|
| 🏠 **Home** | Animated typing roles, profile, technology stack, achievements and skills |
| 📝 **Notes** | Search, block-based editor, Markdown, code blocks with copy button, drafts and publishing |
| 💻 **Code** | Programming profiles |
| 🤖 **IoT & Robotics** | Project editor, hardware components, wiring connections and an interactive diagram |
| 🏆 **Achievements** | Categories, search, certificate photos and PDFs |
| 📄 **Resume** | PDF resume managed from the site |

**Design details**

- 🌗 Light and dark themes with a circular reveal transition
- 🕒 Live Dhaka time in the header
- ☁️ Atmospheric mist transition on scroll
- 🧭 Floating dock navigation
- 📡 RSS feed at `/rss.xml`

## 🔌 Engineering Diagram

Each robotics project turns its component and connection data into an SVG diagram with zoom, clickable parts and replayable wire animation.

An analyzer flags possible overvoltage, mixed voltage domains, shared pins and missing ground links.

> ⚠️ These checks are aids only. They do not prove that a circuit is safe. Always verify against datasheets.

## 🆕 What’s New

- 🔐 Hardened Firestore security rules and admin content management
- 📱 More responsive footer and text layout
- 🧹 Streamlined layout with the curtain effect removed
- 🎨 Updated navigation and styling
- 🧩 New schemas for notes and robotics projects

## 🧱 Architecture

```mermaid
flowchart LR
    V([Visitor]) --> UI[React + Vite app]
    A([Admin]) --> AUTH[Google Sign-In]
    AUTH --> UI
    UI --> DB[(Firestore)]
    UI --> ST[(Cloud Storage)]
    R{{Security Rules}} -.protects.- DB
    R -.protects.- ST
```

## 🔒 Security

- Writes are limited to one verified administrator account by Firebase rules.
- Visitors read published content; drafts stay private.
- Admin controls are shown only on the private development preview.
- Uploads are type and size checked: images up to 5 MB, PDFs up to 10 MB.

## 🚀 Run Locally

You need a recent version of Node.js.

```bash
git clone https://github.com/atikrh-beep/atikurrahman.site.git
cd atikurrahman.site
npm install
npm run dev      # http://localhost:3000
```

| Command | Purpose |
|---|---|
| `npm run build` | Production build |
| `npm run preview` | Preview the build |
| `npm run lint` | TypeScript type check |

To use your own backend, replace `firebase-applet-config.json`, change the admin email in the source and rules, then deploy the rules.

## 📂 Structure

```text
src/
├── components/   # pages, CMS tools, robotics diagram
├── context/      # auth, router, theme
├── services/     # Firestore and Storage operations
├── utils/        # electrical checks, URL safety
└── data/         # profile and default content
```

---

<div align="center">

**Built by [Atikur Rahman](https://github.com/atikrh-beep)** · [LinkedIn](https://bd.linkedin.com/in/md-atikur-rahman-4874aa299)

⭐ Star this repository if you find it useful.

</div>
