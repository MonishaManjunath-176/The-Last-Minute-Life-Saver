import React, { useState, useEffect } from 'react';
import { Task, Priority } from '../types';
import { Trash2, ShieldAlert, Lock, AlertOctagon, CheckCircle2 } from 'lucide-react';

interface TaskListProps {
  tasks: Task[];
  suppressedTaskIds: string[];
  activeEmergencyTask: Task | null;
  onUpdateProgress: (id: string, progress: number) => void;
  onDeleteTask: (id: string) => void;
  currentTimeString: string;
}

function TaskCountdown({ deadlineStr, currentTimeStr }: { deadlineStr: string; currentTimeStr: string }) {
  const [timeLeft, setTimeLeft] = useState('');
  const [isOverdue, setIsOverdue] = useState(false);

  useEffect(() => {
    const calculateTime = () => {
      const diffMs = new Date(deadlineStr).getTime() - Date.now();
      
      if (diffMs <= 0) {
        setIsOverdue(true);
        const absDiff = Math.abs(diffMs);
        const h = Math.floor(absDiff / (1000 * 60 * 60));
        const m = Math.floor((absDiff % (1000 * 60 * 60)) / (1000 * 60));
        setTimeLeft(`OVERDUE BY ${h}H ${m}M`);
        return;
      }

      setIsOverdue(false);
      const h = Math.floor(diffMs / (1000 * 60 * 60));
      const m = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diffMs % (1000 * 60)) / 1000);

      if (h > 24) {
        setTimeLeft(`${Math.floor(h / 24)}D ${h % 24}H REMAINING`);
      } else {
        const pad = (n: number) => String(n).padStart(2, '0');
        setTimeLeft(`${pad(h)}:${pad(m)}:${pad(s)}`);
      }
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [deadlineStr]);

  return (
    <span className={`font-mono text-xs font-bold tracking-widest px-2.5 py-1 rounded-none border ${
      isOverdue 
        ? 'bg-red-500/10 text-red-400 border-red-500/30' 
        : 'bg-slate-900 text-slate-300 border-white/5'
    }`}>
      {timeLeft}
    </span>
  );
}

export default function TaskList({
  tasks,
  suppressedTaskIds,
  activeEmergencyTask,
  onUpdateProgress,
  onDeleteTask,
  currentTimeString,
}: TaskListProps) {
  
  if (tasks.length === 0) {
    return (
      <div className="bg-slate-950 border border-white/5 rounded-none p-10 text-center space-y-3">
        <AlertOctagon className="w-6 h-6 mx-auto text-slate-600" />
        <p className="text-xs uppercase tracking-widest font-mono font-bold text-slate-400">No active targets registered</p>
        <p className="text-[10px] text-slate-500 uppercase tracking-wider">Use the provisioning panel to initialize deadlines.</p>
      </div>
    );
  }

  // Sort tasks: Active emergency goes first, then HIGH, then MEDIUM, then LOW
  const sortedTasks = [...tasks].sort((a, b) => {
    if (activeEmergencyTask?.id === a.id) return -1;
    if (activeEmergencyTask?.id === b.id) return 1;

    const priorityWeight = { HIGH: 3, MEDIUM: 2, LOW: 1 };
    if (priorityWeight[a.priority] !== priorityWeight[b.priority]) {
      return priorityWeight[b.priority] - priorityWeight[a.priority];
    }
    return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
  });

  return (
    <div className="space-y-4">
      {sortedTasks.map((task) => {
        const isEmergency = activeEmergencyTask?.id === task.id;
        const isSuppressed = suppressedTaskIds.includes(task.id);

        let priorityBadgeColor = 'border-slate-800 text-slate-400';
        if (task.priority === 'HIGH') priorityBadgeColor = 'bg-red-500/10 text-red-400 border-red-500/20';
        else if (task.priority === 'MEDIUM') priorityBadgeColor = 'bg-amber-500/10 text-amber-400 border-amber-500/20';
        else if (task.priority === 'LOW') priorityBadgeColor = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';

        if (isSuppressed) {
          return (
            <div
              key={task.id}
              className="relative overflow-hidden bg-slate-950/20 border border-white/5 rounded-none p-6 opacity-20 pointer-events-none transition-all duration-300 select-none"
            >
              <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center z-10">
                <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-950 border border-white/10 text-slate-400 font-mono text-[9px] tracking-[0.2em] uppercase font-bold">
                  <Lock className="w-3 h-3 text-red-500" />
                  Task Suppressed
                </div>
              </div>
              <div className="flex justify-between items-start gap-4 mb-3 filter blur-[1px]">
                <div className="space-y-1">
                  <h4 className="text-sm font-serif italic text-slate-500 line-through">{task.name}</h4>
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-mono font-bold uppercase tracking-widest">{task.priority}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        return (
          <div
            key={task.id}
            className={`transition-all duration-300 rounded-none border p-6 relative overflow-hidden ${
              isEmergency
                ? 'bg-red-500/5 border-red-500/30 shadow-lg shadow-red-950/10'
                : 'bg-slate-950 border-white/10 hover:border-white/20'
            }`}
          >
            {/* Red Pulsing Indicator for Crisis */}
            {isEmergency && (
              <div className="absolute top-0 left-0 w-1 h-full bg-red-500 animate-pulse shadow-[0_0_12px_rgba(239,68,68,0.8)]" />
            )}

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className={`text-[9px] font-mono font-bold uppercase tracking-[0.15em] px-2 py-0.5 border ${priorityBadgeColor}`}>
                    {task.priority}
                  </span>
                  
                  {isEmergency && (
                    <span className="bg-red-500/15 text-red-400 text-[9px] font-mono font-bold tracking-[0.2em] uppercase px-2 py-0.5 border border-red-500/30 animate-pulse flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" />
                      CRITICAL crisis target
                    </span>
                  )}

                  {task.progress >= 100 && (
                    <span className="bg-emerald-500/10 text-emerald-400 text-[9px] font-mono font-bold tracking-widest uppercase px-2 py-0.5 border border-emerald-500/35 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      RESOLVED
                    </span>
                  )}
                </div>

                <h4 className={`text-base md:text-lg font-serif italic tracking-wide leading-relaxed ${
                  isEmergency ? 'text-red-300' : 'text-slate-100'
                }`}>
                  {task.name}
                </h4>
              </div>

              <div className="flex items-center md:items-end justify-between md:flex-col gap-2 shrink-0">
                <TaskCountdown deadlineStr={task.deadline} currentTimeStr={currentTimeString} />
                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  className="text-slate-500 hover:text-red-400 p-2 rounded-none hover:bg-slate-900 transition-colors cursor-pointer border border-transparent hover:border-white/5"
                  title="Remove target"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Custom high-contrast slim progress slider & thin bar style */}
            <div className="space-y-2.5 pt-4 border-t border-white/5">
              <div className="flex justify-between text-[10px] font-mono uppercase tracking-widest">
                <span className="text-slate-400">Tactical Progress</span>
                <span className={`font-mono font-bold ${
                  isEmergency ? 'text-red-400' : 'text-slate-300'
                }`}>
                  {task.progress}%
                </span>
              </div>
              
              {/* Premium progress track */}
              <div className="h-1 w-full bg-slate-900 relative">
                <div 
                  className={`h-full transition-all duration-300 ${
                    isEmergency 
                      ? 'bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]' 
                      : 'bg-slate-400'
                  }`} 
                  style={{ width: `${task.progress}%` }}
                />
              </div>

              {/* Slider Controller */}
              <div className="flex items-center gap-3 pt-1">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={task.progress}
                  onChange={(e) => onUpdateProgress(task.id, Number(e.target.value))}
                  className={`w-full h-1 bg-slate-800 appearance-none cursor-pointer outline-none ${
                    isEmergency ? 'accent-red-500' : 'accent-slate-400'
                  }`}
                />
              </div>

              {isEmergency && task.progress < 30 && (
                <div className="mt-2 text-[10px] text-red-400 font-mono uppercase tracking-wide bg-red-500/5 border border-red-500/20 p-2.5 flex items-start gap-1.5 leading-relaxed">
                  <ShieldAlert className="w-3.5 h-3.5 text-red-500 shrink-0" />
                  <span>
                    Get progress to <strong>30%</strong> or above to deactivate Rescue Mode! Just {30 - task.progress}% more to lower the threat rating.
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
