# 🚨 The Last-Minute Life Saver

An aggressive, highly proactive AI productivity companion designed to detect impending deadline crises, evaluate cognitive tension vectors, and activate an automated **Rescue Mode** with custom-synthesized intervention plans.

---

## 🎨 Visual Identity & Core Concept

**The Last-Minute Life Saver** is not a passive task tracker. It is a highly opinionated, vigilant companion that monitors your objectives and scanning timeline for procrastination warning signs.

When a temporal crisis is detected, the companion activates **Rescue Mode**, introducing high-contrast warning modules, custom synthesizer alerts, and actionable friction-reducing plans to guide you back to focus.

### Key Interactive Modules:

- **🚨 Crisis Evaluation Engine**: Real-time evaluation of crisis intensity metrics from $0$ to $10$. When ratings exceed $7/10$, the app triggers a stateful **Rescue Mode** complete with custom Crimson styling.
- **🔊 Warning Tone Synthesizer**: Utilizes the browser's native **Web Audio API** to generate low-frequency warning pulses (`sawtooth` and `triangle` oscillators) on emergency states, and ambient reassurance tones (`sine` oscillators) during stable phases.
- **🤖 Companion Personality Customizer**: Fine-tune the intervention tone of your companion between three specialized modes:
  - **≖_≖ Sarcastic Companion**: Passive-aggressive witty prompts poking fun at your scheduling.
  - **ಠ益ಠ Drill Sergeant**: Direct, zero-excuses commanding leadership.
  - **☠_☠ Existential Threat**: Philosophical and reality-checking cosmic prompts to trigger sudden wake-up realizations.
- **⚡ Strict 3-Step Execution Plan**: Generates streamlined, single-focus steps targeting immediate friction reduction, progressive execution, and focus consolidation to bypass procrastination loops.
- **🔒 Mock Authentication Architecture**: Fully standalone, zero-dependencies localStorage-based local auth system so users can explore and log in immediately without complex Firebase Authentication console enablement.

---

## 🛠️ Tech Stack & Architecture

- **Frontend**: [React 19](https://react.dev/), [TypeScript](https://www.typescript.org/), [Tailwind CSS v4](https://tailwindcss.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **State & Local Persistence**: Standard React State combined with dynamic LocalStorage tracking.
- **Durable Storage**: [Google Cloud Firestore](https://firebase.google.com/docs/firestore) integration to securely save tasks, metrics, and profiles.
- **Server Environment**: Full-stack Node.js server powered by [Express](https://expressjs.com/) and [Vite Middleware](https://vite.dev/).

---

## 🚀 Setting Up Your Personal Firebase Credentials

To connect your own persistent Firestore database, update the `firebase-applet-config.json` file in the root directory:

```json
{
  "projectId": "YOUR_FIREBASE_PROJECT_ID_HERE",
  "appId": "YOUR_FIREBASE_APP_ID_HERE",
  "apiKey": "YOUR_FIREBASE_API_KEY_HERE",
  "authDomain": "YOUR_FIREBASE_AUTH_DOMAIN_HERE",
  "firestoreDatabaseId": "(default)",
  "storageBucket": "YOUR_FIREBASE_STORAGE_BUCKET_HERE",
  "messagingSenderId": "YOUR_FIREBASE_MESSAGING_SENDER_ID_HERE",
  "measurementId": ""
}
```

---

## 🧑‍💻 Local Development Setup

To run this project locally, clone the repository and run the following commands:

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Boot Development Server**:
   ```bash
   npm run dev
   ```

3. **Production Build**:
   ```bash
   npm run build
   ```

4. **Production Run**:
   ```bash
   npm run start
   ```

---

*“Your calendar is not decoration. It is a commitment.”*
