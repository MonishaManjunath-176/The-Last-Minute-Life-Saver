import React, { useState } from 'react';
import { SensingResult, AggressivenessLevel } from '../types';
import { 
  Flame, 
  Terminal, 
  Copy, 
  Check, 
  Brain, 
  Sparkles, 
  ShieldAlert, 
  Zap, 
  Info,
  Volume2
} from 'lucide-react';

interface SensingViewerProps {
  result: SensingResult | null;
  loading: boolean;
  aggressiveness: AggressivenessLevel;
  onAggressivenessChange: (level: AggressivenessLevel) => void;
  onScanTimeline: () => void;
}

export default function SensingViewer({
  result,
  loading,
  aggressiveness,
  onAggressivenessChange,
  onScanTimeline,
}: SensingViewerProps) {
  const [copied, setCopied] = useState(false);
  const [showJson, setShowJson] = useState(false);

  const copyJson = () => {
    if (!result) return;
    navigator.clipboard.writeText(JSON.stringify(result, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const playSynthesizerWarning = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      if (result?.is_emergency) {
        const osc1 = audioCtx.createOscillator();
        const osc2 = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        
        osc1.frequency.setValueAtTime(120, audioCtx.currentTime);
        osc1.frequency.linearRampToValueAtTime(180, audioCtx.currentTime + 0.3);
        osc1.frequency.linearRampToValueAtTime(120, audioCtx.currentTime + 0.6);
        
        osc2.frequency.setValueAtTime(124, audioCtx.currentTime);
        osc2.frequency.linearRampToValueAtTime(184, audioCtx.currentTime + 0.3);
        osc2.frequency.linearRampToValueAtTime(124, audioCtx.currentTime + 0.6);
        
        gainNode.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.6);
        
        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc1.start();
        osc2.start();
        osc1.stop(audioCtx.currentTime + 0.65);
        osc2.stop(audioCtx.currentTime + 0.65);
      } else {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.15);
        
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
        
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc.start();
        osc.stop(audioCtx.currentTime + 0.2);
      }
    } catch (e) {
      console.warn("Audio Context not supported or started yet.", e);
    }
  };

  const handleScanClick = () => {
    onScanTimeline();
    setTimeout(() => {
      playSynthesizerWarning();
    }, 500);
  };

  const isEmergency = result?.is_emergency ?? false;
  const rating = result?.crisis_rating ?? 0;

  let ratingColor = 'text-emerald-400 border-emerald-500/30 bg-emerald-500/5';
  let ratingLabel = 'SECURE';
  if (rating >= 7) {
    ratingColor = 'text-red-500 border-red-500/50 bg-red-500/10 shadow-[0_0_12px_rgba(239,68,68,0.2)]';
    ratingLabel = 'RESCUE';
  } else if (rating >= 4) {
    ratingColor = 'text-amber-500 border-amber-500/40 bg-amber-500/5';
    ratingLabel = 'WARNING';
  }

  let companionFace = '•_•';
  let companionMood = 'Sensing...';
  if (isEmergency) {
    if (aggressiveness === 'passive-aggressive') {
      companionFace = '≖_≖';
      companionMood = 'Sarcastic Companion';
    } else if (aggressiveness === 'drill-sergeant') {
      companionFace = 'ಠ益ಠ';
      companionMood = 'Drill Sergeant';
    } else {
      companionFace = '☠_☠';
      companionMood = 'Existential Threat';
    }
  } else {
    companionFace = '•◡•';
    companionMood = 'Vigilant Guardian';
  }

  return (
    <div className="space-y-6">
      {/* Aggressiveness Customizer with Elegant Thin Border & Serif Details */}
      <div className="bg-slate-950 border border-white/10 rounded-none p-6 shadow-xl">
        <label htmlFor="aggressiveness-select" className="block text-[10px] uppercase tracking-[0.3em] text-slate-400 font-bold mb-3">
          Companion Aggressiveness Tone
        </label>
        <div className="grid grid-cols-3 gap-3">
          {(['passive-aggressive', 'drill-sergeant', 'existential-threat'] as AggressivenessLevel[]).map((level) => {
            const isSelected = aggressiveness === level;
            const labelMap: Record<string, string> = {
              'passive-aggressive': 'Sarcastic',
              'drill-sergeant': 'Sergeant',
              'existential-threat': 'Threat',
            };
            let selColor = '';
            if (isSelected) {
              if (level === 'passive-aggressive') selColor = 'border-amber-500/60 bg-amber-500/10 text-amber-300';
              else if (level === 'drill-sergeant') selColor = 'border-red-500/60 bg-red-500/10 text-red-400';
              else selColor = 'border-red-500 bg-red-950/20 text-red-500 shadow-[0_0_12px_rgba(239,68,68,0.3)]';
            } else {
              selColor = 'bg-slate-900/40 border-white/5 text-slate-400 hover:border-white/15 hover:text-slate-200';
            }
            return (
              <button
                key={level}
                type="button"
                onClick={() => onAggressivenessChange(level)}
                className={`border rounded-none py-2 px-1 text-xs font-mono uppercase tracking-wider transition-all cursor-pointer ${selColor}`}
              >
                {labelMap[level]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Core Sensing Output - Sophisticated Dark Layout */}
      <div className={`border rounded-none overflow-hidden shadow-2xl transition-all duration-500 bg-slate-950 ${
        isEmergency ? 'border-red-500/40' : 'border-white/10'
      }`}>
        {/* State Banner */}
        <div className={`px-8 py-4 flex items-center justify-between border-b ${
          isEmergency 
            ? 'bg-red-500/5 border-red-500/20 text-red-400' 
            : 'bg-slate-900/50 border-white/10 text-slate-300'
        }`}>
          <div className="flex items-center gap-3">
            {isEmergency ? (
              <div className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.8)] animate-pulse" />
            ) : (
              <div className="w-2.5 h-2.5 rounded-full bg-slate-500" />
            )}
            <span className="font-mono text-xs font-bold tracking-[0.2em] uppercase">
              {isEmergency ? 'RESCUE MODE ACTIVE' : 'TIMELINE MONITOR STABLE'}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {result && (
              <button
                onClick={playSynthesizerWarning}
                className="text-slate-500 hover:text-slate-300 p-1.5 transition-colors cursor-pointer"
                title="Play Audio Warning Signal"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={handleScanClick}
              disabled={loading}
              className={`font-mono text-xs font-bold uppercase tracking-widest px-4 py-2 border flex items-center gap-2 cursor-pointer transition-all ${
                isEmergency
                  ? 'bg-red-500 border-red-400 text-slate-950 hover:bg-red-400 font-black'
                  : 'bg-slate-900 border-white/15 text-slate-200 hover:bg-slate-800'
              } disabled:opacity-50`}
            >
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              {loading ? 'Sensing...' : 'Trigger Scan'}
            </button>
          </div>
        </div>

        {/* Sensing Panel Content */}
        {loading ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-8 h-8 border border-red-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <div className="space-y-1">
              <p className="text-xs font-mono text-slate-400 uppercase tracking-widest">Evaluating temporal parameters...</p>
              <p className="text-[10px] text-slate-600 uppercase tracking-wider">Querying companion neural network</p>
            </div>
          </div>
        ) : result ? (
          <div className="p-8 space-y-8">
            
            {/* Companion Header */}
            <div className="flex flex-col md:flex-row items-start gap-6 bg-slate-900/40 p-6 border border-white/5 rounded-none">
              <div className="flex flex-col items-center shrink-0">
                <span className={`font-serif text-3xl font-bold tracking-wider select-none px-4 py-2 bg-slate-950 border rounded-none ${
                  isEmergency ? 'text-red-500 border-red-500/20' : 'text-slate-300 border-white/10'
                }`}>
                  {companionFace}
                </span>
                <span className="text-[9px] font-mono font-bold text-slate-500 uppercase mt-2 tracking-wider">
                  {companionMood}
                </span>
              </div>
              <div className="flex-1 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-[0.2em] text-slate-400 font-bold">
                    AI Companion Intervention Note
                  </span>
                  <span className={`text-[10px] font-bold font-mono border px-2 py-0.5 uppercase tracking-wider ${ratingColor}`}>
                    Crisis Intensity: {rating}/10 ({ratingLabel})
                  </span>
                </div>
                <p className="text-slate-200 text-sm italic font-serif leading-relaxed">
                  "{result.ai_coaching_nudge}"
                </p>
              </div>
            </div>

            {/* Strict 3-step execution plan */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-slate-400 font-bold">
                <Zap className={`w-3.5 h-3.5 ${isEmergency ? 'text-red-500' : 'text-amber-500'}`} />
                {result.action_layer?.dashboard_title || '3-Step Execution Plan'}
              </div>
              <div className="space-y-4">
                {result.execution_plan.map((step, idx) => {
                  const borderClass = isEmergency && idx === 0 
                    ? 'border-red-500 bg-white/5' 
                    : 'border-white/10 bg-white/[0.02]';
                  const indexColor = isEmergency && idx === 0 
                    ? 'text-red-500' 
                    : 'text-slate-600';

                  return (
                    <div 
                      key={idx} 
                      className={`group relative flex items-start gap-6 p-6 border-l-2 ${borderClass} rounded-none transition-all`}
                    >
                      <div className={`text-4xl font-serif italic ${indexColor} opacity-70 shrink-0`}>
                        0{idx + 1}
                      </div>
                      <div className="space-y-1">
                        {idx === 0 && isEmergency && (
                          <span className="text-[9px] font-bold tracking-[0.2em] text-red-500 uppercase block">
                            Immediate Friction Reduction Target
                          </span>
                        )}
                        <h3 className="text-base font-bold text-white uppercase tracking-tight font-sans">
                          {step}
                        </h3>
                        <p className="text-slate-400 text-xs">
                          {idx === 0 
                            ? "Complete this immediate step to unlock initiation momentum." 
                            : idx === 1 
                              ? "Next step. Maintain concentration without external diversions." 
                              : "Consolidate your progress. You are almost out of danger."}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* JSON Core Visualizer toggle */}
            <div className="pt-4 border-t border-white/5">
              <button
                onClick={() => setShowJson(!showJson)}
                className="w-full flex items-center justify-between py-2 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer text-[10px] font-mono uppercase tracking-widest"
              >
                <span className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5" />
                  {showJson ? 'Hide' : 'Show'} Core Sensing Engine JSON Output
                </span>
                <span>{showJson ? '▲' : '▼'}</span>
              </button>

              {showJson && (
                <div className="mt-4 relative">
                  <div className="absolute right-3 top-3 z-10 flex gap-2">
                    <button
                      onClick={copyJson}
                      className="p-1.5 rounded-none bg-slate-900 border border-white/15 hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-all cursor-pointer"
                      title="Copy raw payload"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <pre className="p-4 bg-slate-950 border border-white/5 rounded-none overflow-x-auto text-[11px] font-mono text-slate-300 leading-relaxed max-h-[300px]">
                    <code>{JSON.stringify(result, null, 2)}</code>
                  </pre>
                  <p className="text-[9px] text-slate-500 font-mono mt-2 uppercase tracking-wider flex items-center gap-1.5">
                    <Info className="w-3 h-3 text-red-400" />
                    Adheres to standard timeline sensing JSON structure.
                  </p>
                </div>
              )}
            </div>

          </div>
        ) : (
          <div className="p-12 text-center space-y-4 text-slate-500">
            <Brain className="w-8 h-8 mx-auto text-slate-700 animate-pulse" />
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-widest text-slate-400 font-bold">Timeline Analytics Loaded</p>
              <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                Trigger a manual scan or update objectives to compile plans.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
