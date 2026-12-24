import { useState } from "react";
import { ListChecks, Plus, X } from "lucide-react";
import { useTasks } from "../context/TasksContext";
import TaskItem, { TaskForm } from "./TaskItem";

export default function TaskList() {
  const { tasks, activeTaskId } = useTasks();
  const [showAdd, setShowAdd] = useState(false);

  return (
    <section className="glass-card task-panel" aria-label="Tasks">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2.5 font-semibold">
          <ListChecks size={21} /> Tasks
        </h2>
        <button
          className="flex items-center gap-1.5 text-sm font-medium rounded-full px-3 -mr-3 min-h-11 hover:bg-white/10"
          aria-expanded={showAdd}
          onClick={() => setShowAdd((v) => !v)}
        >
          {showAdd ? <X size={18} /> : <Plus size={18} />}
          {showAdd ? "Cancel" : "Add task"}
        </button>
      </div>

      {showAdd && <TaskForm onClose={() => setShowAdd(false)} />}

      {tasks.map((task, i) => (
        <TaskItem
          key={task.id}
          task={task}
          index={i}
          isActive={task.id === activeTaskId}
          isFirst={i === 0}
          isLast={i === tasks.length - 1}
        />
      ))}
    </section>
  );
}
