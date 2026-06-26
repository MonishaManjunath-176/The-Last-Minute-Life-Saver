import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import fs from 'fs';
import { GoogleGenAI, Type } from '@google/genai';
import { Task, AggressivenessLevel, SensingResult } from './src/types';

dotenv.config();

// Helper to recursively gather all workspace files (excluding ignored ones)
function getWorkspaceFiles(dir: string, baseDir: string): { relativePath: string; base64Content: string }[] {
  let results: { relativePath: string; base64Content: string }[] = [];
  if (!fs.existsSync(dir)) return results;
  
  const list = fs.readdirSync(dir);
  
  // Basic ignore list to keep repo clean and lightweight
  const ignoredDirs = new Set(['node_modules', '.git', 'dist', '.cache', 'tmp', 'build', '.github']);
  const ignoredFiles = new Set(['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', '.DS_Store']);

  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    
    if (stat && stat.isDirectory()) {
      if (!ignoredDirs.has(file)) {
        results = results.concat(getWorkspaceFiles(fullPath, baseDir));
      }
    } else {
      if (!ignoredFiles.has(file)) {
        const relativePath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
        const contentBuffer = fs.readFileSync(fullPath);
        const base64Content = contentBuffer.toString('base64');
        results.push({ relativePath, base64Content });
      }
    }
  }
  return results;
}

// Lazy initialize Gemini client to avoid crashing if API key is missing
let aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("GEMINI_API_KEY is not defined. AI features will fallback to rule-based responses.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey || "MOCK_KEY",
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  const PORT = 3000;

  // GitHub OAuth authorization URL helper
  app.get('/api/auth/github/url', (req, res) => {
    const clientId = process.env.GITHUB_CLIENT_ID;
    if (!clientId) {
      return res.status(400).json({ error: 'GITHUB_CLIENT_ID is not configured in environment variables. Please add it in AI Studio settings.' });
    }

    const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    const redirectUri = `${appUrl.replace(/\/$/, '')}/auth/callback`;

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'public_repo',
      state: 'the_last_minute_lifesaver_state'
    });

    res.json({ url: `https://github.com/login/oauth/authorize?${params.toString()}` });
  });

  // GitHub OAuth callback handler (exchanges code for OAuth access token)
  app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
    try {
      const { code } = req.query;
      if (!code) {
        return res.status(400).send('OAuth verification failed: Authorization code is missing.');
      }

      const clientId = process.env.GITHUB_CLIENT_ID;
      const clientSecret = process.env.GITHUB_CLIENT_SECRET;

      if (!clientId || !clientSecret) {
        return res.status(500).send('GitHub Client ID or Secret is not configured on the server. Please define GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET in your settings.');
      }

      // Exchange code for GitHub access token
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code: code
        })
      });

      if (!tokenRes.ok) {
        const errText = await tokenRes.text();
        return res.status(tokenRes.status).send(`Failed to exchange code: ${errText}`);
      }

      const tokenData = await tokenRes.json();
      const accessToken = tokenData.access_token;

      if (!accessToken) {
        return res.status(400).send(`Authentication failed: GitHub did not return an access token.`);
      }

      // Render success page to automatically hand over token back to parent window
      res.send(`
        <html>
          <head>
            <title>GitHub Connection Successful</title>
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                height: 100vh;
                background-color: #0b0f19;
                color: #f1f5f9;
                text-align: center;
                margin: 0;
                padding: 24px;
              }
              .card {
                background: linear-gradient(135deg, #1e1b4b 0%, #111827 100%);
                border: 1px solid #312e81;
                border-radius: 16px;
                padding: 40px;
                box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
                max-width: 440px;
              }
              h1 {
                color: #38bdf8;
                font-size: 26px;
                margin-top: 0;
                margin-bottom: 12px;
                letter-spacing: -0.025em;
              }
              p {
                color: #94a3b8;
                font-size: 15px;
                line-height: 1.6;
                margin-bottom: 28px;
              }
              .spinner {
                border: 3px solid rgba(56, 189, 248, 0.1);
                width: 40px;
                height: 40px;
                border-radius: 50%;
                border-left-color: #38bdf8;
                animation: spin 0.8s linear infinite;
                margin: 0 auto;
              }
              @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
              }
            </style>
          </head>
          <body>
            <div class="card">
              <h1>🚨 GitHub Connected!</h1>
              <p>Successfully authenticated. Conveying secure tokens back to The Last-Minute Life Saver interface... This window will close automatically.</p>
              <div class="spinner"></div>
            </div>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'GITHUB_OAUTH_SUCCESS', token: '${accessToken}' }, '*');
                setTimeout(() => {
                  window.close();
                }, 1200);
              } else {
                window.location.href = '/';
              }
            </script>
          </body>
        </html>
      `);

    } catch (error: any) {
      console.error('OAuth Callback Error:', error);
      res.status(500).send(`Authentication error: ${error.message}`);
    }
  });

  // REST endpoint to create repository and push all project files recursively
  app.post('/api/github/push', async (req, res) => {
    try {
      const { token, repoName, description } = req.body;
      if (!token) {
        return res.status(400).json({ error: 'GitHub access token is required' });
      }

      const targetRepo = (repoName || 'the-last-minute-life-saver').trim();
      const targetDesc = (description || 'An aggressive, proactive AI productivity companion designed to detect impending deadline crises. Created with AI Studio.').trim();

      const headers = {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'User-Agent': 'the-last-minute-life-saver'
      };

      // 1. Get user details to know the login owner
      const userRes = await fetch('https://api.github.com/user', { headers });
      if (!userRes.ok) {
        const errorText = await userRes.text();
        return res.status(userRes.status).json({ error: 'Failed to authorize with GitHub API', details: errorText });
      }
      const userData = await userRes.json();
      const owner = userData.login;

      // 2. Check if the repository already exists or needs creation
      let repoExists = false;
      const checkRepoRes = await fetch(`https://api.github.com/repos/${owner}/${targetRepo}`, { headers });
      if (checkRepoRes.ok) {
        repoExists = true;
      }

      if (!repoExists) {
        // Create public repository
        const createRepoRes = await fetch('https://api.github.com/user/repos', {
          method: 'POST',
          headers: {
            ...headers,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name: targetRepo,
            description: targetDesc,
            private: false,
            has_issues: true,
            has_projects: false,
            has_wiki: false
          })
        });

        if (!createRepoRes.ok) {
          const errorText = await createRepoRes.text();
          return res.status(createRepoRes.status).json({ error: 'Failed to create brand new public repository', details: errorText });
        }
      }

      // 3. Scan workspace recursively to gather file base64 contents
      const files = getWorkspaceFiles(process.cwd(), process.cwd());

      // 4. Sequence upload to create the initial commit on the branch
      const uploadResults = [];
      for (const file of files) {
        let sha: string | undefined;

        // Check if the file already exists in case repository existed previously
        if (repoExists) {
          const fileCheckRes = await fetch(`https://api.github.com/repos/${owner}/${targetRepo}/contents/${file.relativePath}`, { headers });
          if (fileCheckRes.ok) {
            const fileCheckData = await fileCheckRes.json();
            sha = fileCheckData.sha;
          }
        }

        const putBody: any = {
          message: `Synchronize: ${file.relativePath}`,
          content: file.base64Content
        };
        if (sha) {
          putBody.sha = sha;
        }

        const uploadFileRes = await fetch(`https://api.github.com/repos/${owner}/${targetRepo}/contents/${file.relativePath}`, {
          method: 'PUT',
          headers: {
            ...headers,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(putBody)
        });

        if (!uploadFileRes.ok) {
          const errText = await uploadFileRes.text();
          uploadResults.push({ path: file.relativePath, success: false, error: errText });
        } else {
          uploadResults.push({ path: file.relativePath, success: true });
        }
      }

      res.json({
        success: true,
        owner,
        repo: targetRepo,
        url: `https://github.com/${owner}/${targetRepo}`,
        filesCount: files.length,
        uploadResults
      });

    } catch (error: any) {
      console.error('GitHub Push Error:', error);
      res.status(500).json({ error: 'Internal Server Error during export', details: error.message });
    }
  });

  // REST API for timeline sensing
  app.post('/api/analyze', async (req, res) => {
    try {
      const { tasks = [], aggressiveness = 'drill-sergeant', currentTime, panicMessage = '' } = req.body as {
        tasks: Task[];
        aggressiveness: AggressivenessLevel;
        currentTime?: string;
        panicMessage?: string;
      };

      const now = currentTime ? new Date(currentTime) : new Date();

      // 1. Programmatic sensing rules
      // Rule 1: If a high-priority deadline is less than 3 hours away and progress is under 30%, is_emergency MUST be true.
      let is_emergency = false;
      let active_emergency_task: Task | null = null;

      // Filter tasks that are high priority and under 30% progress
      const criticalCandidates = tasks.filter(
         (t) => t.priority === 'HIGH' && t.progress < 30
      );

      let closestEmergencyDiff = Infinity;

      for (const task of criticalCandidates) {
        const deadlineTime = new Date(task.deadline).getTime();
        const diffMs = deadlineTime - now.getTime();
        const diffHours = diffMs / (1000 * 60 * 60);

        // Less than 3 hours away and in the future (or slightly overdue, within 1 hour, to stay in crisis mode)
        if (diffHours > -1 && diffHours < 3) {
          is_emergency = true;
          if (diffMs < closestEmergencyDiff) {
            closestEmergencyDiff = diffMs;
            active_emergency_task = task;
          }
        }
      }

      // Check panicMessage for emergency triggers
      const lowerPanic = panicMessage.toLowerCase();
      if (lowerPanic.includes('math') || lowerPanic.includes('chemistry') || lowerPanic.includes('overwhelmed') || lowerPanic.includes('frozen') || lowerPanic.includes('panic') || lowerPanic.includes('crisis') || lowerPanic.includes('urgent')) {
        is_emergency = true;
      }

      // Rule 2: If is_emergency is true, suppress all long-term or low-priority tasks and focus entirely on the crisis.
      let suppressed_task_ids: string[] = [];
      if (is_emergency) {
        // If we don't have an active emergency task from the tasks array, try to find any high priority task
        if (!active_emergency_task) {
          active_emergency_task = tasks.find(t => t.priority === 'HIGH') || tasks[0] || null;
        }
        if (active_emergency_task) {
          suppressed_task_ids = tasks
            .filter((t) => t.id !== active_emergency_task!.id)
            .map((t) => t.id);
        }
      }

      // 2. Fallback Values (Master Orchestration Engine)
      let detected_profile = 'The Ignorer';
      let theme_color_theme: 'CRIMSON_CRISIS' | 'AMBER_WARNING' | 'CALM_BLUE' = 'CALM_BLUE';
      let notification_headline = 'Your calendar is not decoration. It is a commitment.';
      let tone_description = 'Direct, no-nonsense accountability alerts.';
      let dashboard_title = 'ROUTINE REVIEW: SCHEDULE ALIGNMENT SWEEP';
      let steps = [
        { step: 1, action: "Friction Killer: Review your outstanding agenda items and acknowledge them inside the system interface." },
        { step: 2, action: "Next Movement: Commit to one 30-minute block for task synchronization." },
        { step: 3, action: "Distraction Suppression: Set your status to Do Not Disturb to execute the outstanding review." }
      ];

      let execution_plan = steps.map(s => s.action);
      let ai_coaching_nudge = 'You are in standard standby mode. Stop procrastinating and synchronize your targets.';
      let crisis_rating = 3;

      // Rule-based override by parsing panicMessage or standard emergency checks
      let matchedPreset = false;
      const lowerPanicStr = lowerPanic.trim();

      // Check for exact preset strings or close matches to bypass API latency/errors completely
      if (
        lowerPanicStr.includes('math assignment due in 2 hours') || 
        lowerPanicStr.includes('formulas are totally overwhelming') ||
        lowerPanicStr.includes('math freeze')
      ) {
        detected_profile = 'The Overwhelmed';
        theme_color_theme = 'CRIMSON_CRISIS';
        notification_headline = 'Do not try to solve the entire problem set right now. Just open your scratchpad.';
        tone_description = 'Highly structured, step-by-step tactical guidance designed to break paralysis by reducing task friction.';
        dashboard_title = 'CRITICAL PROTOCOL: MATHEMATICS FREEZE INTERCEPT';
        steps = [
          { step: 1, action: "Friction Killer: Open a blank document or grab a piece of paper and write down just the first formula's known variables. Nothing else." },
          { step: 2, action: "Next Movement: Write out step one of that single equation. Ignore the rest of the page." },
          { step: 3, action: "Distraction Suppression: Flip your phone face down across the room. You are in full-screen focus mode for the next 20 minutes." }
        ];
        execution_plan = steps.map(s => s.action);
        ai_coaching_nudge = 'Breathe. Close all YouTube tabs. You do not need to solve all of it now. Just grab a pen, write one formula down, and block out the rest. Action cures fear.';
        crisis_rating = 9;
        is_emergency = true;
        matchedPreset = true;
      } else if (
        lowerPanicStr.includes('critical cloud database') || 
        lowerPanicStr.includes('watching youtube videos') || 
        lowerPanicStr.includes('swiped away 6 calendar alerts') ||
        lowerPanicStr.includes('underestimator')
      ) {
        detected_profile = 'The Underestimator';
        theme_color_theme = 'AMBER_WARNING';
        notification_headline = 'A 10-hour project cannot be crammed into the final 2 hours. Let\'s knock out the environment setup today.';
        tone_description = 'Direct reality-check framing designed to counter scheduling optimism and prevent a future crisis.';
        dashboard_title = 'PROACTIVE INTERVENTION: PRE-EMPTIVE REPOSITORY STRIKE';
        steps = [
          { step: 1, action: "Friction Killer: Spend exactly 5 minutes creating the empty project repository on GitHub and initializing your README file." },
          { step: 2, action: "Next Movement: Block out a 1-hour window on your calendar today specifically to outline the initial database schema." },
          { step: 3, action: "Boundary Setting: Secure an insurance policy for your future sleep. Do this little bit now so your weekend remains entirely empty." }
        ];
        execution_plan = steps.map(s => s.action);
        ai_coaching_nudge = 'You are in a dangerous comfort zone. Three days will evaporate. Creating the empty repository now acts as a psychological bookmark. Lock it in.';
        crisis_rating = 5;
        is_emergency = false;
        matchedPreset = true;
      } else if (
        lowerPanicStr.includes('standard calendar sweep') || 
        lowerPanicStr.includes('organize my schedule for the upcoming week') ||
        lowerPanicStr.includes('ignorer')
      ) {
        detected_profile = 'The Ignorer';
        theme_color_theme = 'CALM_BLUE';
        notification_headline = 'Your calendar is not decoration. It is a commitment.';
        tone_description = 'Direct, no-nonsense accountability alerts.';
        dashboard_title = 'ROUTINE REVIEW: SCHEDULE ALIGNMENT SWEEP';
        steps = [
          { step: 1, action: "Friction Killer: Review your outstanding agenda items and acknowledge them inside the system interface." },
          { step: 2, action: "Next Movement: Commit to one 30-minute block for task synchronization." },
          { step: 3, action: "Distraction Suppression: Set your status to Do Not Disturb to execute the outstanding review." }
        ];
        execution_plan = steps.map(s => s.action);
        ai_coaching_nudge = 'You are in standard standby mode. Stop procrastinating and synchronize your targets.';
        crisis_rating = 3;
        is_emergency = false;
        matchedPreset = true;
      } else {
        // Fallback keyword parsing for custom inputs when no preset matched
        if (is_emergency || lowerPanicStr.includes('math') || lowerPanicStr.includes('overwhelmed') || lowerPanicStr.includes('frozen')) {
          detected_profile = 'The Overwhelmed';
          theme_color_theme = 'CRIMSON_CRISIS';
          notification_headline = 'Do not try to solve the entire problem set right now. Just open your scratchpad.';
          tone_description = 'Highly structured, step-by-step tactical guidance designed to break paralysis by reducing task friction.';
          dashboard_title = 'CRITICAL PROTOCOL: MATHEMATICS FREEZE INTERCEPT';
          steps = [
            { step: 1, action: "Friction Killer: Open a blank document or grab a piece of paper and write down just the first formula's known variables. Nothing else." },
            { step: 2, action: "Next Movement: Write out step one of that single equation. Ignore the rest of the page." },
            { step: 3, action: "Distraction Suppression: Flip your phone face down across the room. You are in full-screen focus mode for the next 20 minutes." }
          ];
          execution_plan = steps.map(s => s.action);
          ai_coaching_nudge = 'Breathe. Close all YouTube tabs. You do not need to solve all of it now. Just grab a pen, write one formula down, and block out the rest. Action cures fear.';
          crisis_rating = 9;
          is_emergency = true;
        } else if (lowerPanicStr.includes('data') || lowerPanicStr.includes('project') || lowerPanicStr.includes('3 days') || lowerPanicStr.includes('chilling') || lowerPanicStr.includes('underestimat') || lowerPanicStr.includes('later')) {
          detected_profile = 'The Underestimator';
          theme_color_theme = 'AMBER_WARNING';
          notification_headline = 'A 10-hour project cannot be crammed into the final 2 hours. Let\'s knock out the environment setup today.';
          tone_description = 'Direct reality-check framing designed to counter scheduling optimism and prevent a future crisis.';
          dashboard_title = 'PROACTIVE INTERVENTION: PRE-EMPTIVE REPOSITORY STRIKE';
          steps = [
            { step: 1, action: "Friction Killer: Spend exactly 5 minutes creating the empty project repository on GitHub and initializing your README file." },
            { step: 2, action: "Next Movement: Block out a 1-hour window on your calendar today specifically to outline the initial database schema." },
            { step: 3, action: "Boundary Setting: Secure an insurance policy for your future sleep. Do this little bit now so your weekend remains entirely empty." }
          ];
          execution_plan = steps.map(s => s.action);
          ai_coaching_nudge = 'You are in a dangerous comfort zone. Three days will evaporate. Creating the empty repository now acts as a psychological bookmark. Lock it in.';
          crisis_rating = 5;
          is_emergency = false;
        }
      }

      // Try AI call if API key is present and no preset matched
      const apiKey = process.env.GEMINI_API_KEY;
      if (apiKey && apiKey !== 'MY_GEMINI_API_KEY' && apiKey.trim() !== '' && !matchedPreset) {
        try {
          const ai = getAiClient();
          
          let aiPrompt = `You are "The Last-Minute Life Saver," an aggressive, proactive AI productivity companion featuring the "Master Orchestration Engine."
Your job is to detect the user's psychological procrastination profile, assign a theme_color_theme ('CRIMSON_CRISIS', 'AMBER_WARNING', or 'CALM_BLUE'), and formulate a strict 3-step action layer.

USER STATUS:
- Simulated time: ${now.toISOString()}
- Tasks list: ${JSON.stringify(tasks)}
- Custom panic context: "${panicMessage}"
- Selected aggressiveness level: "${aggressiveness}"

PROFILE DIRECTIVES:
1. "The Overwhelmed" (Theme: CRIMSON_CRISIS): For users who freeze, panic, have high stress, or have high-priority tasks with < 30% progress due in < 3 hours. Strategy: micro-steps to reduce task friction. Tone: structured, gentle but direct, extremely low-friction guidance.
2. "The Underestimator" (Theme: AMBER_WARNING): For users who have some days left, feel no rush, are "just chilling," or show scheduling optimism. Strategy: pre-emptive actions, realistic calendar blocks. Tone: realistic, direct reality-check.
3. "The Ignorer" (Theme: CALM_BLUE): For users with standard tasks or who have been ignoring alerts. Strategy: instant synchronization, scheduling commitments. Tone: strict, accountability-focused, no-nonsense.

Your response must strictly adhere to the following JSON schema. Make your copy highly direct, human, punchy, and aggressive depending on the selected aggressiveness level:
- 'passive-aggressive': sarcastic, mocking their procrastination.
- 'drill-sergeant': extremely loud, urgent, shouting in capital letters, demanding action.
- 'existential-threat': bleak, intense, explaining the total failure of their future if they don't move.`;

          const response = await ai.models.generateContent({
            model: 'gemini-3.5-flash',
            contents: aiPrompt,
            config: {
              systemInstruction: "You are the core of the Last-Minute Life Saver. Return strictly JSON matching the response schema. Be direct, punchy, and highly creative.",
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  is_emergency: { type: Type.BOOLEAN },
                  detected_profile: { type: Type.STRING },
                  urgency_style: {
                    type: Type.OBJECT,
                    properties: {
                      theme_color_theme: { type: Type.STRING, description: "Must be exactly 'CRIMSON_CRISIS', 'AMBER_WARNING', or 'CALM_BLUE'" },
                      notification_headline: { type: Type.STRING, description: "A high-impact tailored headline statement (e.g. Do not try to solve the entire problem set right now...)" },
                      tone_description: { type: Type.STRING }
                    },
                    required: ['theme_color_theme', 'notification_headline', 'tone_description']
                  },
                  action_layer: {
                    type: Type.OBJECT,
                    properties: {
                      dashboard_title: { type: Type.STRING, description: "Title for the intervention dashboard (e.g., CRITICAL PROTOCOL: MATHEMATICS FREEZE INTERCEPT)" },
                      steps: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            step: { type: Type.INTEGER },
                            action: { type: Type.STRING, description: "Tailored action beginning with a prefix like 'Friction Killer:', 'Next Movement:', 'Distraction Suppression:', or 'Boundary Setting:'" }
                          },
                          required: ['step', 'action']
                        }
                      }
                    },
                    required: ['dashboard_title', 'steps']
                  },
                  ai_coaching_nudge: { type: Type.STRING, description: "A highly aggressive coaching statement based on their profile and selected aggressiveness." },
                  crisis_rating: { type: Type.INTEGER, description: "Rating from 1 to 10" }
                },
                required: ['is_emergency', 'detected_profile', 'urgency_style', 'action_layer', 'ai_coaching_nudge', 'crisis_rating']
              }
            }
          });

          if (response.text) {
            const parsed = JSON.parse(response.text.trim());
            is_emergency = !!parsed.is_emergency;
            detected_profile = parsed.detected_profile || detected_profile;
            if (parsed.urgency_style) {
              const u = parsed.urgency_style;
              if (u.theme_color_theme === 'CRIMSON_CRISIS' || u.theme_color_theme === 'AMBER_WARNING' || u.theme_color_theme === 'CALM_BLUE') {
                theme_color_theme = u.theme_color_theme;
              }
              notification_headline = u.notification_headline || notification_headline;
              tone_description = u.tone_description || tone_description;
            }
            if (parsed.action_layer) {
              const a = parsed.action_layer;
              dashboard_title = a.dashboard_title || dashboard_title;
              if (Array.isArray(a.steps) && a.steps.length > 0) {
                steps = a.steps;
                execution_plan = a.steps.map((s: any) => s.action);
              }
            }
            ai_coaching_nudge = parsed.ai_coaching_nudge || ai_coaching_nudge;
            crisis_rating = typeof parsed.crisis_rating === 'number' ? parsed.crisis_rating : crisis_rating;
          }
        } catch (geminiError: any) {
          console.warn("Gemini API overloaded or unavailable. Seamlessly engaged keyword-parsed backup strategy:", geminiError?.message || geminiError);
        }
      }

      const result: SensingResult = {
        is_emergency,
        active_emergency_task,
        suppressed_task_ids,
        execution_plan,
        ai_coaching_nudge,
        crisis_rating,
        analyzed_at: now.toISOString(),
        detected_profile,
        urgency_style: {
          theme_color_theme,
          notification_headline,
          tone_description,
        },
        action_layer: {
          dashboard_title,
          steps,
        },
      };

      res.json(result);
    } catch (error: any) {
      console.error('Analysis error:', error);
      res.status(500).json({ error: 'Failed to analyze timeline', details: error.message });
    }
  });

  // Serve frontend static files
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`The Last-Minute Life Saver server is running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
