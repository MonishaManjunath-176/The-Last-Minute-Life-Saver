import React, { useState } from 'react';
import { Task, Priority } from '../types';
import { Plus, Calendar, AlertTriangle } from 'lucide-react';

interface TaskFormProps {
  onAddTask: (task: Omit<Task, 'id'>) => void;
  defaultDeadline: string;
}

export default function TaskForm({ onAddTask, defaultDeadline }: TaskFormProps) {
  const [name, setName] = useState('');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [deadline, setDeadline] = useState(defaultDeadline);
  const [progress, setProgress] = useState(0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    onAddTask({
      name: name.trim(),
      priority,
      deadline: new Date(deadline).toISOString(),
      progress,
    });

    setName('');
    setProgress(0);
  };

  return (
    <form
      id="task-form"
      onSubmit={handleSubmit}
      className="bg-slate-950 border border-white/10 rounded-none p-6 shadow-xl space-y-6"
    >
      <div>
        <h3 className="text-base font-serif italic text-slate-100 flex items-center gap-2">
          <Plus className="w-4 h-4 text-red-500" />
          Provision New Objective
        </h3>
        <p className="text-[10px] uppercase tracking-wider text-slate-500 font-mono mt-1">
          Register upcoming deadlines for evaluation
        </p>
      </div>

      <div className="space-y-4">
        {/* Task Name */}
        <div>
          <label htmlFor="task-name" className="block text-[10px] uppercase tracking-[0.2em] text-slate-400 font-bold mb-2">
            Task Name
          </label>
          <input
            id="task-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Deliver Quarterly Financial Slide Outline"
            className="w-full bg-slate-900 border border-white/5 focus:border-red-500 focus:ring-0 rounded-none px-4 py-2.5 text-slate-100 text-sm placeholder:text-slate-600 transition-all outline-none font-sans"
          />
        </div>

        {/* Priority & Progress Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Priority Select */}
          <div>
            <label htmlFor="task-priority" className="block text-[10px] uppercase tracking-[0.2em] text-slate-400 font-bold mb-2">
              Threat Classification
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['LOW', 'MEDIUM', 'HIGH'] as Priority[]).map((p) => {
                const isSelected = priority === p;
                let colorClass = '';
                if (isSelected) {
                  if (p === 'HIGH') colorClass = 'bg-red-500/10 border-red-500 text-red-400 font-bold';
                  else if (p === 'MEDIUM') colorClass = 'bg-amber-500/10 border-amber-500 text-amber-400';
                  else colorClass = 'bg-emerald-500/10 border-emerald-500 text-emerald-400';
                } else {
                  colorClass = 'border-white/5 bg-slate-900/60 text-slate-500 hover:border-white/15 hover:text-slate-300';
                }

                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`border rounded-none text-[10px] font-mono py-2 uppercase tracking-wider transition-all text-center cursor-pointer ${colorClass}`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Progress Slider */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label htmlFor="task-progress" className="block text-[10px] uppercase tracking-[0.2em] text-slate-400 font-bold">
                Current Progress
              </label>
              <span className="text-xs font-mono font-bold text-slate-300 bg-slate-900 px-2 py-0.5 border border-white/5">
                {progress}%
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="task-progress"
                type="range"
                min="0"
                max="100"
                step="5"
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-full accent-red-500 h-1 bg-slate-800 appearance-none cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Deadline Picker */}
        <div>
          <label htmlFor="task-deadline" className="block text-[10px] uppercase tracking-[0.2em] text-slate-400 font-bold mb-2">
            Target Completion Deadline
          </label>
          <div className="relative">
            <input
              id="task-deadline"
              type="datetime-local"
              required
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full bg-slate-900 border border-white/5 focus:border-red-500 focus:ring-0 rounded-none pl-10 pr-4 py-2.5 text-slate-200 text-sm font-mono outline-none transition-all"
            />
            <Calendar className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
          </div>
          {priority === 'HIGH' && progress < 30 && (
            <div className="mt-3 text-[10px] uppercase tracking-wide text-red-400 font-mono font-bold flex items-start gap-1.5 leading-relaxed bg-red-500/5 p-2.5 border border-red-500/10">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
              <span>Warning: Deadlines &lt; 3h with &lt; 30% progress will force emergency mode.</span>
            </div>
          )}
        </div>

        {/* Submit */}
        <button
          id="task-submit-btn"
          type="submit"
          className="w-full bg-red-500 hover:bg-red-400 active:bg-red-600 text-slate-950 font-black py-3 rounded-none text-xs uppercase tracking-[0.3em] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-red-500/10 mt-2"
        >
          <Plus className="w-4 h-4" /> Register Target
        </button>
      </div>
    </form>
  );
}
