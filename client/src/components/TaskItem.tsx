import { ChevronDown, ChevronUp, Circle, CircleCheck, Ellipsis, Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTasks, type Task } from "../context/TasksContext";

interface TaskItemProps {
  task: Task;
  index: number;
  isActive: boolean;
  isFirst: boolean;
  isLast: boolean;
}

export default function TaskItem({ task, index, isActive, isFirst, isLast }: TaskItemProps) {
  const { deleteTask, toggleDone, setActiveTask, reorderTask } = useTasks();
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const select = () => setActiveTask(isActive ? null : task.id);
  const Status = task.done ? CircleCheck : Circle;

  if (editing) return <TaskForm task={task} onClose={() => setEditing(false)} />;

  return (
    <div className="task-row">
      <div className="flex items-center gap-2">
        <button className="icon-button -ml-2" aria-label={`Complete ${task.title}`}
          aria-pressed={task.done} onClick={() => toggleDone(task.id)}>
          <Status size={19} />
        </button>
        <button className="text-left flex-1 min-w-0 truncate disabled:line-through" disabled={task.done}
          aria-pressed={isActive} title={isActive ? "Unset active" : "Set as active"} onClick={select}>
          {isActive && !task.done && <span className="inline-block bg-white w-2 h-2 rounded-full mr-2" />}
          {task.title}
        </button>
        <span className="text-xs tabular-nums text-white/80">
          {task.completedPomodoros}/{task.estimatedPomodoros}
        </span>
        <button className="icon-button -mr-2" aria-label={`Actions for ${task.title}`}
          aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <Ellipsis size={20} />
        </button>
      </div>
      {expanded && (
        <div className="flex flex-wrap items-center justify-end gap-1">
          {!task.done && (
            <button className="mr-auto text-sm underline underline-offset-4" onClick={select}>
              {isActive ? "Unset active" : "Focus"}
            </button>
          )}
          {!isFirst && (
            <button className="icon-button" title="Move up" onClick={() => reorderTask(index, index - 1)}>
              <ChevronUp size={18} />
            </button>
          )}
          {!isLast && (
            <button className="icon-button" title="Move down" onClick={() => reorderTask(index, index + 1)}>
              <ChevronDown size={18} />
            </button>
          )}
          <button className="icon-button" title="Edit" onClick={() => { setEditing(true); setExpanded(false); }}>
            <Pencil size={16} />
          </button>
          <button className="icon-button" title="Delete" onClick={() => deleteTask(task.id)}>
            <Trash2 size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

export function TaskForm({ task, onClose }: { task?: Task; onClose: () => void }) {
  const { addTask, updateTask } = useTasks();
  const [title, setTitle] = useState(task?.title ?? "");
  const [est, setEst] = useState(task?.estimatedPomodoros ?? 1);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (task) updateTask(task.id, { title: title.trim(), estimatedPomodoros: est });
    else addTask(title.trim(), est);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="task-form">
      <input
        aria-label="Task title"
        placeholder="What are you working on?"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onFocus={(e) => e.currentTarget.form?.scrollIntoView({ block: "nearest" })}
        autoFocus
      />
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <label className="flex items-center gap-2">
          Sessions
          <input
            type="number"
            aria-label="Estimated sessions"
            value={est}
            onChange={(e) => setEst(Math.max(1, parseInt(e.target.value, 10) || 1))}
            min={1} max={20}
          />
        </label>
        <div className="flex items-center gap-3">
          {task && <button type="button" onClick={onClose}>Cancel</button>}
          <button className="primary px-5" type="submit" disabled={!title.trim()}>
            {task ? "Save" : "Add"}
          </button>
        </div>
      </div>
    </form>
  );
}
