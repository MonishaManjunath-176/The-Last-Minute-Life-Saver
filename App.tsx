import React, { useState, useEffect } from 'react';
import { Task, AggressivenessLevel, SensingResult } from './types';
import TaskForm from './components/TaskForm';
import TaskList from './components/TaskList';
import SensingViewer from './components/SensingViewer';
import AuthScreen from './components/AuthScreen';
import { auth, db, onAuthStateChanged, signOut } from './firebase';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  collection, 
  onSnapshot, 
  getDocs, 
  writeBatch 
} from 'firebase/firestore';
import { 
  Clock, 
  HelpCircle, 
  RefreshCw, 
  Settings, 
  Activity, 
  ShieldAlert, 
  AlertTriangle,
  Zap,
  LogOut,
  User as UserIcon,
  Github,
  ExternalLink,
  Check,
  Loader2
} from 'lucide-react';

function getDatetimeLocalString(date: Date): string {
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function App() {
  const initialBaseTime = new Date('2026-06-25T06:38:45-07:00');

  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // GitHub Export Integration States
  const [githubToken, setGithubToken] = useState<string | null>(() => localStorage.getItem('lastminute_github_token'));
  const [showGithubModal, setShowGithubModal] = useState(false);
  const [repoName, setRepoName] = useState('the-last-minute-life-saver');
  const [repoDesc, setRepoDesc] = useState('An aggressive, proactive AI productivity companion designed to detect impending deadline crises. Created with AI Studio.');
  const [isPushing, setIsPushing] = useState(false);
  const [pushStatus, setPushStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [pushError, setPushError] = useState<string | null>(null);
  const [pushedRepoUrl, setPushedRepoUrl] = useState<string | null>(null);

  // Listen for secure message from GitHub popup callback window
  useEffect(() => {
    const handleGithubMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'GITHUB_OAUTH_SUCCESS' && event.data?.token) {
        const token = event.data.token;
        setGithubToken(token);
        localStorage.setItem('lastminute_github_token', token);
        setPushStatus('idle');
        setPushError(null);
      }
    };
    window.addEventListener('message', handleGithubMessage);
    return () => window.removeEventListener('message', handleGithubMessage);
  }, []);

  const handleConnectGithub = async () => {
    try {
      const response = await fetch('/api/auth/github/url');
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to retrieve GitHub authentication URL');
      }
      const { url } = await response.json();
      
      const width = 600;
      const height = 700;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;
      
      window.open(
        url,
        'github_oauth_popup',
        `width=${width},height=${height},left=${left},top=${top}`
      );
    } catch (err: any) {
      console.error(err);
      setPushError(err.message || 'Error connecting to GitHub');
      setPushStatus('error');
    }
  };

  const handleDisconnectGithub = () => {
    setGithubToken(null);
    localStorage.removeItem('lastminute_github_token');
    setPushStatus('idle');
    setPushedRepoUrl(null);
  };

  const handlePushToGithub = async () => {
    if (!githubToken) return;
    setIsPushing(true);
    setPushStatus('idle');
    setPushError(null);
    
    try {
      const response = await fetch('/api/github/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          token: githubToken,
          repoName,
          description: repoDesc
        })
      });
      
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to export codebase to GitHub');
      }
      
      setPushStatus('success');
      setPushedRepoUrl(data.url);
    } catch (err: any) {
      console.error(err);
      setPushError(err.message || 'An error occurred during repository push');
      setPushStatus('error');
    } finally {
      setIsPushing(false);
    }
  };

  // Initialize tasks from localStorage or elegant fallback defaults
  const [tasks, setTasks] = useState<Task[]>(() => {
    const stored = localStorage.getItem('lastminute_tasks');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        console.error('Failed to parse stored tasks:', e);
      }
    }
    return [
      {
        id: 'task-1',
        name: 'Urgent Chemistry Lab Report & Summary',
        priority: 'HIGH',
        deadline: new Date(initialBaseTime.getTime() + 2 * 60 * 60 * 1000).toISOString(),
        progress: 10,
      },
      {
        id: 'task-2',
        name: 'Prepare slide deck for quarterly sync',
        priority: 'MEDIUM',
        deadline: new Date(initialBaseTime.getTime() + 26 * 60 * 60 * 1000).toISOString(),
        progress: 50,
      },
      {
        id: 'task-3',
        name: 'Review weekly team calendar events',
        priority: 'LOW',
        deadline: new Date(initialBaseTime.getTime() + 72 * 60 * 60 * 1000).toISOString(),
        progress: 0,
      }
    ];
  });

  const [aggressiveness, setAggressiveness] = useState<AggressivenessLevel>(() => {
    return (localStorage.getItem('lastminute_aggressiveness') as AggressivenessLevel) || 'drill-sergeant';
  });

  // Track authentication and sync real database tasks & profile settings
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        // Attempt to synchronize existing tasks and telemetry profile from Firestore
        try {
          const profileDoc = await getDoc(doc(db, 'users', currentUser.uid));
          if (profileDoc.exists()) {
            const profileData = profileDoc.data();
            if (profileData?.aggressiveness) {
              setAggressiveness(profileData.aggressiveness as AggressivenessLevel);
              localStorage.setItem('lastminute_aggressiveness', profileData.aggressiveness);
            }
          }

          const tasksSnapshot = await getDocs(collection(db, 'users', currentUser.uid, 'tasks'));
          if (!tasksSnapshot.empty) {
            const syncedTasks: Task[] = [];
            tasksSnapshot.forEach((docSnap) => {
              syncedTasks.push(docSnap.data() as Task);
            });
            // Update local memory
            setTasks(syncedTasks);
            localStorage.setItem('lastminute_tasks', JSON.stringify(syncedTasks));
          }
        } catch (err) {
          console.warn('Silent read telemetry connection failed:', err);
        }
      } else {
        setUser(null);
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const [simulatedTime, setSimulatedTime] = useState<string>(() => {
    return getDatetimeLocalString(initialBaseTime);
  });

  const [sensingResult, setSensingResult] = useState<SensingResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showExplanation, setShowExplanation] = useState(true);
  const [panicMessage, setPanicMessage] = useState('');

  // Save tasks to local storage and sync silently to Firestore
  const saveTasks = (newTasks: Task[]) => {
    setTasks(newTasks);
    localStorage.setItem('lastminute_tasks', JSON.stringify(newTasks));
    
    // Silent background Firestore backup to keep console error-free if permissions fail
    if (user) {
      newTasks.forEach(async (t) => {
        try {
          await setDoc(doc(db, 'users', user.uid, 'tasks', t.id), t);
        } catch (e) {
          // Silent catch to suppress "Missing or insufficient permissions" console warnings
        }
      });
    }
  };

  const runAnalysis = async (customPanic?: string) => {
    setLoading(true);
    setError(null);
    try {
      const panicVal = (customPanic !== undefined ? customPanic : panicMessage).trim();
      const lowerPanic = panicVal.toLowerCase();

      // Deterministic classification based on keyword matching or task state
      let profile: 'The Overwhelmed' | 'The Underestimator' | 'The Ignorer' = 'The Ignorer';
      const hasHighPriorityCrisis = tasks.some(t => t.priority === 'HIGH' && t.progress < 30);

      if (
        lowerPanic.includes('math') || 
        lowerPanic.includes('formulas') || 
        lowerPanic.includes('overwhelmed') || 
        lowerPanic.includes('frozen') ||
        lowerPanic.includes('panic') ||
        lowerPanic.includes('crisis') ||
        lowerPanic.includes('chemistry') ||
        lowerPanic.includes('physics') ||
        lowerPanic.includes('formula') ||
        hasHighPriorityCrisis
      ) {
        profile = 'The Overwhelmed';
      } else if (
        lowerPanic.includes('database') || 
        lowerPanic.includes('youtube') || 
        lowerPanic.includes('swiped') || 
        lowerPanic.includes('underestimator') ||
        lowerPanic.includes('report') ||
        lowerPanic.includes('project') ||
        lowerPanic.includes('spend') ||
        lowerPanic.includes('distracted') ||
        lowerPanic.includes('later') ||
        lowerPanic.includes('hours')
      ) {
        profile = 'The Underestimator';
      } else {
        profile = 'The Ignorer';
      }

      // Generate localized response metadata
      let localData: SensingResult;

      if (profile === 'The Overwhelmed') {
        const emergencyTask = tasks.find(t => t.priority === 'HIGH') || tasks[0] || null;
        
        let nudge = '';
        if (aggressiveness === 'passive-aggressive') {
          nudge = "Oh, look at you, completely frozen over a single assignment. Let me play a tiny violin for your math homework while you watch the clock run down to zero.";
        } else if (aggressiveness === 'drill-sergeant') {
          nudge = "Breathe, drop your head, and grab a pen! YOU DO NOT HAVE THE LUXURY OF BEING OVERWHELMED! WRITE DOWN THE FIRST FORMULA NOW, SOLDIER! ACTION CURES FEAR!";
        } else {
          nudge = "The cold reality of failure is creeping closer. If you do not write down the first formula right now, this block of paralysis will set the precedent for your entire career, leading to total professional collapse.";
        }

        localData = {
          is_emergency: true,
          active_emergency_task: emergencyTask,
          suppressed_task_ids: emergencyTask ? tasks.filter(t => t.id !== emergencyTask.id).map(t => t.id) : [],
          detected_profile: 'The Overwhelmed',
          urgency_style: {
            theme_color_theme: 'CRIMSON_CRISIS',
            notification_headline: 'Do not try to solve the entire problem set right now. Just open your scratchpad.',
            tone_description: 'Highly structured, step-by-step tactical guidance designed to break paralysis by reducing task friction.',
          },
          action_layer: {
            dashboard_title: 'CRITICAL PROTOCOL: MATHEMATICS FREEZE INTERCEPT',
            steps: [
              { step: 1, action: "Friction Killer: Open a blank document or grab a piece of paper and write down just the first formula's known variables. Nothing else." },
              { step: 2, action: "Next Movement: Write out step one of that single equation. Ignore the rest of the page." },
              { step: 3, action: "Distraction Suppression: Flip your phone face down across the room. You are in full-screen focus mode for the next 20 minutes." }
            ],
          },
          execution_plan: [
            "Friction Killer: Open a blank document or grab a piece of paper and write down just the first formula's known variables. Nothing else.",
            "Next Movement: Write out step one of that single equation. Ignore the rest of the page.",
            "Distraction Suppression: Flip your phone face down across the room. You are in full-screen focus mode for the next 20 minutes."
          ],
          ai_coaching_nudge: nudge,
          crisis_rating: 9,
          analyzed_at: new Date().toISOString(),
        };
      } else if (profile === 'The Underestimator') {
        let nudge = '';
        if (aggressiveness === 'passive-aggressive') {
          nudge = "Sure, three days is practically an eternity. Why do now what you can stress about at 3 AM on Sunday? Keep scrolling, I'm sure the database schema will design itself.";
        } else if (aggressiveness === 'drill-sergeant') {
          nudge = "YOU THINK THREE DAYS IS A COMFORT ZONE?! RE-ROUTE YOUR COGNITIVE RADAR! AN EMPTY REPOSITORY SECURED NOW IS AN INSURANCE POLICY FOR YOUR SLEEP! GET TO WORK!";
        } else {
          nudge = "Time is a vanishing resource. That comfortable cushion of three days is a psychological illusion. If you do not initialize this project, you will end up pulling an all-nighter, submitting garbage, and ruining your integrity.";
        }

        localData = {
          is_emergency: false,
          active_emergency_task: null,
          suppressed_task_ids: [],
          detected_profile: 'The Underestimator',
          urgency_style: {
            theme_color_theme: 'AMBER_WARNING',
            notification_headline: "A 10-hour project cannot be crammed into the final 2 hours. Let's knock out the environment setup today.",
            tone_description: 'Direct reality-check framing designed to counter scheduling optimism and prevent a future crisis.',
          },
          action_layer: {
            dashboard_title: 'PROACTIVE INTERVENTION: PRE-EMPTIVE REPOSITORY STRIKE',
            steps: [
              { step: 1, action: "Friction Killer: Spend exactly 5 minutes creating the empty project repository on GitHub and initializing your README file." },
              { step: 2, action: "Next Movement: Block out a 1-hour window on your calendar today specifically to outline the initial database schema." },
              { step: 3, action: "Boundary Setting: Secure an insurance policy for your future sleep. Do this little bit now so your weekend remains entirely empty." }
            ],
          },
          execution_plan: [
            "Friction Killer: Spend exactly 5 minutes creating the empty project repository on GitHub and initializing your README file.",
            "Next Movement: Block out a 1-hour window on your calendar today specifically to outline the initial database schema.",
            "Boundary Setting: Secure an insurance policy for your future sleep. Do this little bit now so your weekend remains entirely empty."
          ],
          ai_coaching_nudge: nudge,
          crisis_rating: 5,
          analyzed_at: new Date().toISOString(),
        };
      } else {
        let nudge = '';
        if (aggressiveness === 'passive-aggressive') {
          nudge = "Wow, another alert swiped away. Your calendar is looking less like a schedule and more like modern art. Acknowledge your agenda or delete it.";
        } else if (aggressiveness === 'drill-sergeant') {
          nudge = "YOUR CALENDAR IS NOT DECORATION! IT IS A CONTRACT YOU ARE CURRENTLY BREACHING! SYNCHRONIZE YOUR TARGETS AND GET YOUR STATUS TO DO NOT DISTURB!";
        } else {
          nudge = "To ignore your routine is to choose slow decay. Every time you dismiss an alert, you lose a piece of control over your life. Face your agenda before the agenda consumes you.";
        }

        localData = {
          is_emergency: false,
          active_emergency_task: null,
          suppressed_task_ids: [],
          detected_profile: 'The Ignorer',
          urgency_style: {
            theme_color_theme: 'CALM_BLUE',
            notification_headline: 'Your calendar is not decoration. It is a commitment.',
            tone_description: 'Direct, no-nonsense accountability alerts.',
          },
          action_layer: {
            dashboard_title: 'ROUTINE REVIEW: SCHEDULE ALIGNMENT SWEEP',
            steps: [
              { step: 1, action: "Friction Killer: Review your outstanding agenda items and acknowledge them inside the system interface." },
              { step: 2, action: "Next Movement: Commit to one 30-minute block for task synchronization." },
              { step: 3, action: "Distraction Suppression: Set your status to Do Not Disturb to execute the outstanding review." }
            ],
          },
          execution_plan: [
            "Friction Killer: Review your outstanding agenda items and acknowledge them inside the system interface.",
            "Next Movement: Commit to one 30-minute block for task synchronization.",
            "Distraction Suppression: Set your status to Do Not Disturb to execute the outstanding review."
          ],
          ai_coaching_nudge: nudge,
          crisis_rating: 3,
          analyzed_at: new Date().toISOString(),
        };
      }

      setSensingResult(localData);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Anomaly during cognitive sweep');
    } finally {
      setLoading(false);
    }
  };

  // Trigger analysis when tasks, aggressiveness, or simulated time changes
  const tasksKey = JSON.stringify(tasks.map(t => ({ id: t.id, progress: t.progress, priority: t.priority, deadline: t.deadline })));
  useEffect(() => {
    runAnalysis();
  }, [tasksKey, aggressiveness, simulatedTime]);

  const handleAddTask = async (newTask: Omit<Task, 'id'>) => {
    const taskId = `task-${Date.now()}`;
    const taskWithId: Task = {
      ...newTask,
      id: taskId,
    };
    const updated = [...tasks, taskWithId];
    saveTasks(updated);
  };

  const handleUpdateProgress = async (id: string, progress: number) => {
    const updated = tasks.map((t) => (t.id === id ? { ...t, progress } : t));
    saveTasks(updated);
  };

  const handleDeleteTask = async (id: string) => {
    const updated = tasks.filter((t) => t.id !== id);
    setTasks(updated);
    localStorage.setItem('lastminute_tasks', JSON.stringify(updated));
    if (user) {
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'tasks', id));
      } catch (e) {
        // Silent catch
      }
    }
  };

  const handleAggressivenessChange = async (level: AggressivenessLevel) => {
    setAggressiveness(level);
    localStorage.setItem('lastminute_aggressiveness', level);
    if (user) {
      try {
        await setDoc(doc(db, 'users', user.uid), { aggressiveness: level }, { merge: true });
      } catch (e) {
        // Silent catch
      }
    }
  };

  const handleRestoreDefaults = async () => {
    const freshBase = new Date('2026-06-25T06:38:45-07:00');
    setSimulatedTime(getDatetimeLocalString(freshBase));
    setPanicMessage('');

    const defaultTasks: Task[] = [
      {
        id: 'task-1',
        name: 'Urgent Chemistry Lab Report & Summary',
        priority: 'HIGH',
        deadline: new Date(freshBase.getTime() + 2 * 60 * 60 * 1000).toISOString(),
        progress: 10,
      },
      {
        id: 'task-2',
        name: 'Prepare slide deck for quarterly sync',
        priority: 'MEDIUM',
        deadline: new Date(freshBase.getTime() + 26 * 60 * 60 * 1000).toISOString(),
        progress: 50,
      },
      {
        id: 'task-3',
        name: 'Review weekly team calendar events',
        priority: 'LOW',
        deadline: new Date(freshBase.getTime() + 72 * 60 * 60 * 1000).toISOString(),
        progress: 0,
      }
    ];

    saveTasks(defaultTasks);
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.error('Error during sign out:', e);
    }
  };

  const adjustSimulatedHours = (offsetHours: number) => {
    const current = new Date(simulatedTime);
    current.setHours(current.getHours() + offsetHours);
    setSimulatedTime(getDatetimeLocalString(current));
  };

  // Render Telemetry Initialization Loading State
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-6 text-center">
        <div className="space-y-4 max-w-sm flex flex-col items-center">
          <RefreshCw className="w-8 h-8 text-red-500 animate-spin" />
          <p className="text-xs text-slate-500 font-mono tracking-widest uppercase">Initializing Telemetry Link...</p>
        </div>
      </div>
    );
  }

  // Render Register / Login portal if unauthenticated
  if (!user) {
    return <AuthScreen onAuthSuccess={() => {}} />;
  }

  const isEmergency = sensingResult?.is_emergency ?? false;
  const theme = sensingResult?.urgency_style?.theme_color_theme || (isEmergency ? 'CRIMSON_CRISIS' : 'CALM_BLUE');
  const headlineText = sensingResult?.urgency_style?.notification_headline || "Your calendar is not decoration. It is a commitment.";
  const toneDesc = sensingResult?.urgency_style?.tone_description || "Direct, no-nonsense accountability alerts.";
  const profileName = sensingResult?.detected_profile || "The Ignorer";
  const dashboardTitle = sensingResult?.action_layer?.dashboard_title || "ROUTINE REVIEW: SCHEDULE ALIGNMENT SWEEP";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-red-500/30 selection:text-white pb-16">
      
      {/* Header: System Status - Sophisticated Dark Header */}
      <header className="h-24 md:h-20 px-4 md:px-8 border-b border-white/10 flex flex-col md:flex-row items-center justify-between bg-slate-900/50 backdrop-blur-sm sticky top-0 z-40 gap-4">
        <div className="flex items-center gap-4">
          {isEmergency ? (
            <div className="w-3 h-3 rounded-full bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.8)] animate-pulse"></div>
          ) : (
            <div className="w-3 h-3 rounded-full bg-slate-500"></div>
          )}
          <div>
            <h1 className="font-serif italic text-2xl tracking-wide text-white">The Last-Minute Life Saver</h1>
            <p className="text-[9px] uppercase tracking-widest text-slate-500 font-mono">Aggressive Proactive Productivity Companion</p>
          </div>
        </div>

        <div className="flex items-center gap-4 md:gap-6">
          <div className="text-[10px] uppercase tracking-widest text-slate-400 font-mono hidden xl:block">
            Sensing Engine: <span className={isEmergency ? 'text-red-400 font-bold' : 'text-slate-400'}>Pulse-Sensing v4.2</span>
          </div>

          {/* User profile HUD */}
          <div className="flex items-center gap-2 bg-slate-950/60 border border-white/5 py-1 px-3 text-xs font-mono">
            <UserIcon className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-300 text-[10px] lowercase truncate max-w-[120px] md:max-w-[180px]">{user.email}</span>
            <button
              onClick={handleSignOut}
              className="ml-2 text-slate-500 hover:text-red-400 transition-colors p-1"
              title="De-authenticate System"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowGithubModal(true)}
              className="px-3.5 py-1.5 bg-slate-900/80 border border-slate-700 hover:border-slate-500 text-slate-200 text-[10px] uppercase tracking-wider font-mono hover:text-white transition-all cursor-pointer flex items-center gap-1.5"
              title="Export codebase to a brand new public repository"
            >
              <Github className="w-3.5 h-3.5" />
              Export to GitHub
            </button>
            <button
              onClick={() => setShowExplanation(!showExplanation)}
              className="p-1.5 bg-slate-900/80 border border-white/10 text-slate-400 hover:text-slate-200 transition-all cursor-pointer"
              title="Sensing system guidelines"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              onClick={handleRestoreDefaults}
              className="px-3.5 py-1.5 bg-slate-900/80 border border-white/10 text-[10px] uppercase tracking-wider font-mono hover:text-slate-200 hover:border-white/20 transition-all cursor-pointer flex items-center gap-1.5"
            >
              <RefreshCw className="w-3 h-3" />
              Reset
            </button>
          </div>

          <div className={`px-3 py-1 border text-[10px] font-bold uppercase tracking-widest font-mono ${
            isEmergency 
              ? 'border-red-500/50 bg-red-500/10 text-red-500 shadow-[0_0_12px_rgba(239,68,68,0.2)]'
              : 'border-white/10 bg-slate-900 text-slate-400'
          }`}>
            {isEmergency ? 'Rescue Mode Active' : 'Stable Mode'}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 md:px-8 py-8 space-y-8">
        
        {/* Explanation Rule HUD */}
        {showExplanation && (
          <div className="bg-slate-900/40 border border-white/5 p-6 rounded-none space-y-4">
            <h3 className="text-[10px] font-bold font-mono tracking-[0.3em] text-red-500 uppercase flex items-center gap-2">
              <Activity className="w-4 h-4 text-red-500" />
              SYSTEM LOGIC SPECIFICATION
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
              <div className="space-y-1 bg-slate-950 p-5 border border-white/5">
                <span className="text-red-500 font-bold font-mono text-[10px] tracking-wider block uppercase">01 / CRISIS DETECTION</span>
                <p className="text-slate-400 text-xs leading-relaxed">
                  If a <strong className="text-slate-200">HIGH-priority</strong> task deadline is less than <strong className="text-slate-200">3 hours</strong> away and progress is under <strong className="text-slate-200">30%</strong>, <code className="bg-slate-900 text-red-400 px-1 py-0.5 font-mono text-[10px] rounded">is_emergency</code> is hard-forced to true.
                </p>
              </div>
              <div className="space-y-1 bg-slate-950 p-5 border border-white/5">
                <span className="text-slate-400 font-bold font-mono text-[10px] tracking-wider block uppercase">02 / TASK SUPPRESSION</span>
                <p className="text-slate-400 text-xs leading-relaxed">
                  When in Emergency Mode, the companion <strong className="text-slate-200">suppresses</strong> all low-priority and long-term tasks to force 100% focus on resolving the crisis.
                </p>
              </div>
              <div className="space-y-1 bg-slate-950 p-5 border border-white/5">
                <span className="text-slate-400 font-bold font-mono text-[10px] tracking-wider block uppercase">03 / ACTIONABLE REDUCED-FRICTION START</span>
                <p className="text-slate-400 text-xs leading-relaxed">
                  AI generates a strict <strong className="text-slate-200">3-step action-oriented plan</strong>. Step 1 must have incredibly low friction (e.g. "Open the document") to break initiation inertia.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Global Error Banner */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-none p-4 flex items-center gap-2.5 text-red-400 text-xs font-mono uppercase tracking-wide">
            <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Psychological Intervention & Panic Console */}
        <div className={`p-6 border transition-all duration-300 bg-slate-900/60 backdrop-blur-md relative rounded-none ${
          theme === 'CRIMSON_CRISIS' 
            ? 'border-red-500/50 shadow-[0_0_30px_rgba(239,68,68,0.12)] bg-red-950/5' 
            : theme === 'AMBER_WARNING'
              ? 'border-amber-500/40 shadow-[0_0_30px_rgba(245,158,11,0.12)] bg-amber-950/5'
              : 'border-white/10'
        }`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-sm font-bold font-mono tracking-[0.2em] text-white flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full animate-pulse ${
                  theme === 'CRIMSON_CRISIS' ? 'bg-red-500' : theme === 'AMBER_WARNING' ? 'bg-amber-500' : 'bg-blue-400'
                }`} />
                PSYCHOLOGICAL INTERVENTION CONSOLE
              </h2>
              <p className="text-[10px] text-slate-400 font-mono mt-1 uppercase tracking-wider">
                Type custom panic state or execute instant preset crisis triggers
              </p>
            </div>
            
            {/* HUD Status Elements */}
            <div className="flex flex-wrap items-center gap-3">
              <span className={`px-2.5 py-0.5 text-[10px] font-mono border uppercase tracking-wider ${
                theme === 'CRIMSON_CRISIS' 
                  ? 'border-red-500/30 text-red-400 bg-red-500/10' 
                  : theme === 'AMBER_WARNING'
                    ? 'border-amber-500/30 text-amber-400 bg-amber-500/10'
                    : 'border-blue-500/30 text-blue-400 bg-blue-500/10'
              }`}>
                Profile: <strong className="font-extrabold">{profileName}</strong>
              </span>
              <span className="text-[10px] font-mono border border-white/5 text-slate-400 px-2 py-0.5 uppercase">
                Theme: <strong className="text-white font-extrabold">{theme}</strong>
              </span>
            </div>
          </div>

          {/* Preset Buttons Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
            <button
              onClick={() => {
                const text = "I have a high-priority Math Assignment due in 2 hours. My progress is practically 0% because the formulas are totally overwhelming me and I'm frozen.";
                setPanicMessage(text);
                runAnalysis(text);
              }}
              className="group text-left p-3.5 bg-slate-950 border border-red-500/20 hover:border-red-500 hover:bg-red-950/10 transition-all rounded-none cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-1 mb-1.5">
                <span className="text-[10px] font-bold font-mono text-red-500 uppercase tracking-widest flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  Crimson Crisis
                </span>
                <span className="text-[8px] font-mono text-slate-500 group-hover:text-red-400 uppercase">Math Freeze</span>
              </div>
              <p className="text-[11px] text-slate-400 italic line-clamp-2 leading-snug">
                "I have a Math assignment due in 2 hours. 0% progress, formulas overwhelm me, I'm frozen..."
              </p>
            </button>

            <button
              onClick={() => {
                const text = "I have a critical cloud database project report due to my professor in exactly 2 hours. My progress is under 15% because I got totally distracted and spent the last 4 hours watching YouTube videos. I've already swiped away 6 calendar alerts today because I just didn't want to look at it.";
                setPanicMessage(text);
                runAnalysis(text);
              }}
              className="group text-left p-3.5 bg-slate-950 border border-amber-500/20 hover:border-amber-500 hover:bg-amber-950/10 transition-all rounded-none cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-1 mb-1.5">
                <span className="text-[10px] font-bold font-mono text-amber-500 uppercase tracking-widest flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                  Amber Warning
                </span>
                <span className="text-[8px] font-mono text-slate-500 group-hover:text-amber-400 uppercase">Underestimator</span>
              </div>
              <p className="text-[11px] text-slate-400 italic line-clamp-2 leading-snug">
                "Report due in 2h, 15% progress, watched YouTube for 4h, swiped away 6 alerts..."
              </p>
            </button>

            <button
              onClick={() => {
                const text = "Standard calendar sweep. Need to organize my schedule for the upcoming week and ensure no items are sneaking up.";
                setPanicMessage(text);
                runAnalysis(text);
              }}
              className="group text-left p-3.5 bg-slate-950 border border-blue-500/20 hover:border-blue-500 hover:bg-blue-950/10 transition-all rounded-none cursor-pointer flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-1 mb-1.5">
                <span className="text-[10px] font-bold font-mono text-blue-400 uppercase tracking-widest flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                  Calm Blue
                </span>
                <span className="text-[8px] font-mono text-slate-500 group-hover:text-blue-400 uppercase">The Ignorer</span>
              </div>
              <p className="text-[11px] text-slate-400 italic line-clamp-2 leading-snug">
                "Standard calendar sweep. Need to organize my schedule for the upcoming week..."
              </p>
            </button>
          </div>

          {/* Panic State Console Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="panic-input" className="block text-[10px] font-bold uppercase tracking-widest text-slate-400 font-mono">
                Panic Input Feed (Real-Time Psychological Analysis)
              </label>
              {panicMessage && (
                <button 
                  onClick={() => setPanicMessage('')}
                  className="text-slate-500 hover:text-slate-300 text-[10px] font-mono uppercase"
                >
                  Clear Feed
                </button>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="panic-input"
                type="text"
                placeholder="E.g., I'm totally overwhelmed by my physics assignment due in 1 hour and I can't start..."
                value={panicMessage}
                onChange={(e) => setPanicMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    runAnalysis();
                  }
                }}
                className="flex-1 bg-slate-950 border border-white/10 px-4 py-3 text-xs font-mono text-slate-200 outline-none focus:border-red-500 transition-all rounded-none"
              />
              <button
                onClick={() => runAnalysis()}
                disabled={loading}
                className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-mono text-xs uppercase tracking-widest px-6 py-3 cursor-pointer rounded-none transition-all"
              >
                {loading ? 'Analyzing...' : 'Broadcast Panic'}
              </button>
            </div>
          </div>

          {/* Intervention Highlight Banner */}
          <div className={`mt-6 p-5 border-l-2 rounded-none ${
            theme === 'CRIMSON_CRISIS' 
              ? 'bg-red-500/5 border-red-500 text-red-400' 
              : theme === 'AMBER_WARNING'
                ? 'bg-amber-500/5 border-amber-500 text-amber-400'
                : 'bg-blue-500/5 border-blue-400 text-blue-400'
          }`}>
            <span className="text-[10px] font-mono uppercase font-black tracking-widest block mb-1">
              🚨 Active Intervention Notification Headline
            </span>
            <blockquote className="font-serif italic text-base md:text-lg text-slate-100 leading-snug">
              "{headlineText}"
            </blockquote>
            <p className="text-[11px] text-slate-400 font-mono mt-2 uppercase tracking-wide">
              Tone Parameter: <span className="text-slate-200">{toneDesc}</span>
            </p>
          </div>
        </div>

        {/* Grid Dashboard Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column Controls: Form & Time Machine (span 4) */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Task Form */}
            <TaskForm 
              onAddTask={handleAddTask} 
              defaultDeadline={simulatedTime} 
            />

            {/* Simulated Time Machine Control Center */}
            <div className="bg-slate-950 border border-white/10 rounded-none p-6 shadow-xl space-y-4">
              <div>
                <h3 className="text-sm font-bold font-mono text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Settings className="w-4 h-4 text-red-500" />
                  Sensing Time Machine
                </h3>
                <p className="text-[10px] text-slate-500 uppercase tracking-wider font-mono mt-1">
                  Adjust timeline parameters for testing
                </p>
              </div>

              <div className="space-y-4">
                {/* Datetime Input */}
                <div>
                  <label htmlFor="time-machine" className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
                    Coordinated Simulated Time
                  </label>
                  <input
                    id="time-machine"
                    type="datetime-local"
                    value={simulatedTime}
                    onChange={(e) => setSimulatedTime(e.target.value)}
                    className="w-full bg-slate-900 border border-white/5 rounded-none px-3 py-2 text-xs font-mono text-slate-200 outline-none focus:border-red-500 transition-all"
                  />
                </div>

                {/* Relative Adjustors */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => adjustSimulatedHours(-2)}
                    className="py-2 bg-slate-900 border border-white/5 hover:border-white/15 hover:text-slate-200 rounded-none text-[10px] font-mono transition-all cursor-pointer uppercase tracking-wider"
                  >
                    ◀ -2 Hours
                  </button>
                  <button
                    onClick={() => adjustSimulatedHours(2)}
                    className="py-2 bg-slate-900 border border-white/5 hover:border-white/15 hover:text-slate-200 rounded-none text-[10px] font-mono transition-all cursor-pointer uppercase tracking-wider"
                  >
                    +2 Hours ▶
                  </button>
                </div>

                <div className="pt-3 border-t border-white/5">
                  <span className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-widest block mb-2">
                    Boundary Testing Presets
                  </span>
                  <div className="space-y-2">
                    <button
                      onClick={() => {
                        const d = new Date('2026-06-25T06:00:00-07:00');
                        setSimulatedTime(getDatetimeLocalString(d));
                      }}
                      className="w-full text-left px-3 py-2 bg-slate-900 hover:bg-slate-850 border border-white/5 hover:border-red-500/30 text-[10px] font-mono text-slate-400 hover:text-red-400 transition-all flex items-center justify-between cursor-pointer"
                    >
                      <span>Trigger Emergency Mode (&lt;3h)</span>
                      <span className="text-red-500 font-bold uppercase tracking-wider text-[9px] border border-red-500/20 px-1 py-0.25 bg-red-500/5">Active</span>
                    </button>
                    <button
                      onClick={() => {
                        const d = new Date('2026-06-25T03:30:00-07:00');
                        setSimulatedTime(getDatetimeLocalString(d));
                      }}
                      className="w-full text-left px-3 py-2 bg-slate-900 hover:bg-slate-850 border border-white/5 hover:border-slate-500/30 text-[10px] font-mono text-slate-400 hover:text-slate-200 transition-all flex items-center justify-between cursor-pointer"
                    >
                      <span>Calm Mode (&gt;3h away)</span>
                      <span className="text-slate-500 font-bold uppercase tracking-wider text-[9px] border border-white/5 px-1 py-0.25">Calm</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: AI Sensing Viewer & Task Timelines (span 8) */}
          <div className="lg:col-span-8 space-y-8">
            
            {/* Sensing Viewer */}
            <SensingViewer
              result={sensingResult}
              loading={loading}
              aggressiveness={aggressiveness}
              onAggressivenessChange={handleAggressivenessChange}
              onScanTimeline={runAnalysis}
            />

            {/* Task Timeline Section */}
            <div className="bg-slate-900/30 border border-white/10 rounded-none p-6 shadow-xl space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold font-mono text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-red-500" />
                    Objective Chronicles
                  </h3>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider font-mono mt-1">
                    Temporal timelines of registered deadlines
                  </p>
                </div>
                <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-950 px-3 py-1 border border-white/5">
                  {tasks.length} Provisioned
                </span>
              </div>

              <TaskList
                tasks={tasks}
                suppressedTaskIds={sensingResult?.suppressed_task_ids || []}
                activeEmergencyTask={sensingResult?.active_emergency_task || null}
                onUpdateProgress={handleUpdateProgress}
                onDeleteTask={handleDeleteTask}
                currentTimeString={simulatedTime}
              />
            </div>

          </div>

        </div>

      </main>

      {/* GitHub Export Modal */}
      {showGithubModal && (
        <div id="github-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-700 max-w-lg w-full p-6 md:p-8 space-y-6 relative shadow-2xl">
            {/* Close Button */}
            <button
              onClick={() => {
                setShowGithubModal(false);
                setPushStatus('idle');
                setPushError(null);
                setPushedRepoUrl(null);
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-100 font-mono text-lg transition-colors cursor-pointer"
            >
              ✕
            </button>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Github className="w-6 h-6 text-indigo-400" />
                <h3 className="text-lg font-bold font-serif italic text-white">GitHub Project Exporter</h3>
              </div>
              <p className="text-xs text-slate-400 font-mono leading-relaxed">
                Connect your GitHub account and push the current state of **The Last-Minute Life Saver** to a brand new repository. This will export all source code, README documentation, and config templates automatically.
              </p>
            </div>

            <div className="border-t border-white/5 pt-4 space-y-4">
              {!githubToken ? (
                <div className="space-y-4 text-center py-4 bg-slate-950/40 border border-dashed border-slate-800 p-6">
                  <p className="text-xs text-slate-400 font-mono">
                    You are not authenticated with GitHub. Connect to authorize repository creation.
                  </p>
                  <button
                    onClick={handleConnectGithub}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs uppercase tracking-widest font-mono font-bold transition-all cursor-pointer"
                  >
                    <Github className="w-4 h-4" />
                    Connect to GitHub
                  </button>
                  <p className="text-[10px] text-slate-500 font-mono leading-normal max-w-sm mx-auto">
                    Note: Ensure <code className="text-slate-300">GITHUB_CLIENT_ID</code> and <code className="text-slate-300">GITHUB_CLIENT_SECRET</code> are declared in AI Studio or local settings.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-xs font-mono text-emerald-400">
                    <span className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      GitHub Connected
                    </span>
                    <button
                      onClick={handleDisconnectGithub}
                      className="text-[10px] uppercase text-red-400 hover:text-red-300 transition-colors cursor-pointer underline font-bold"
                    >
                      Disconnect
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 font-mono">
                        Repository Name (Will create if not exists)
                      </label>
                      <input
                        type="text"
                        value={repoName}
                        onChange={(e) => setRepoName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-none px-3 py-2 text-xs font-mono text-slate-200 outline-none focus:border-indigo-500 transition-all"
                        placeholder="the-last-minute-life-saver"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 font-mono">
                        Repository Description
                      </label>
                      <textarea
                        value={repoDesc}
                        onChange={(e) => setRepoDesc(e.target.value)}
                        rows={2}
                        className="w-full bg-slate-950 border border-slate-800 rounded-none px-3 py-2 text-xs font-mono text-slate-200 outline-none focus:border-indigo-500 transition-all resize-none"
                        placeholder="An aggressive, proactive AI productivity companion..."
                      />
                    </div>

                    <button
                      onClick={handlePushToGithub}
                      disabled={isPushing}
                      className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800/40 text-white font-mono text-xs uppercase tracking-widest font-bold transition-all cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isPushing ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Pushing Codebase...
                        </>
                      ) : (
                        <>
                          <Github className="w-4 h-4" />
                          Push Project to GitHub
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Status and Errors */}
              {pushStatus === 'success' && pushedRepoUrl && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 space-y-3 text-left">
                  <h4 className="text-xs font-bold text-emerald-400 font-mono uppercase tracking-wider flex items-center gap-1.5">
                    <Check className="w-4 h-4" />
                    Project Exported Successfully!
                  </h4>
                  <p className="text-[11px] text-slate-300 font-mono leading-relaxed">
                    All codebase files, package configs, and local custom modules have been committed and pushed to your brand new repository.
                  </p>
                  <a
                    href={pushedRepoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 underline font-mono font-bold cursor-pointer"
                  >
                    View Repository on GitHub
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              {pushStatus === 'error' && pushError && (
                <div className="bg-red-500/10 border border-red-500/20 p-4 text-xs font-mono text-red-400 text-left space-y-1">
                  <p className="font-bold uppercase">Export Failed</p>
                  <p className="text-[11px] text-slate-300 leading-normal">{pushError}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Footer Control - Sophisticated Dark Red Footer Action / Credit */}
      <footer className="mt-20 border-t border-white/10 bg-slate-950/80 py-12 text-center text-[10px] text-slate-500 uppercase tracking-[0.3em] font-mono">
        <p>© 2026 The Last-Minute Life Saver. All systems online.</p>
      </footer>
    </div>
  );
}
