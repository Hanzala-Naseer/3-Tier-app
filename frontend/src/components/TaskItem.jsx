function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '';
}

export default function TaskItem({ task, onToggle, onEdit, onDelete }) {
  const done = task.status === 'completed';
  return (
    <li className={`task ${done ? 'done' : ''}`} data-testid="task-item" data-task-id={task._id}>
      <div className="task-main">
        <input type="checkbox" className="toggle" checked={done} onChange={() => onToggle(task)}
          aria-label={`Mark ${task.title} as ${done ? 'pending' : 'completed'}`} />
        <div>
          <h3 className="task-title">{task.title}</h3>
          {task.description && <p className="task-desc">{task.description}</p>}
          <div className="meta">
            <span className={`badge priority-${task.priority}`}>{task.priority}</span>
            <span className={`badge status-${task.status}`} data-testid="task-status">{task.status}</span>
            <span className="time">Created {formatDate(task.createdAt)}</span>
            <span className="time">Updated {formatDate(task.updatedAt)}</span>
          </div>
        </div>
      </div>
      <div className="task-actions">
        <button type="button" className="btn small edit-btn" onClick={() => onEdit(task)}>Edit</button>
        <button type="button" className="btn small danger delete-btn" onClick={() => onDelete(task)}>Delete</button>
      </div>
    </li>
  );
}
