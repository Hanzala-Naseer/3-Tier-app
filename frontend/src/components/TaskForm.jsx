import { useEffect, useState } from 'react';

const EMPTY = { title: '', description: '', priority: 'medium', status: 'pending' };

export function validateTask(task) {
  const errors = {};
  const title = task.title.trim();
  if (!title) errors.title = 'Title is required';
  else if (title.length < 3 || title.length > 100) errors.title = 'Title must be between 3 and 100 characters';
  if (task.description.trim().length > 500) errors.description = 'Description must be at most 500 characters';
  return errors;
}

export default function TaskForm({ editingTask, onSubmit, onCancel, submitting }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setForm(editingTask
      ? { title: editingTask.title, description: editingTask.description || '', priority: editingTask.priority, status: editingTask.status }
      : EMPTY);
    setErrors({});
  }, [editingTask]);

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateTask(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const ok = await onSubmit({ ...form, title: form.title.trim(), description: form.description.trim() });
    if (ok && !editingTask) setForm(EMPTY);
  };

  return (
    <form className="card task-form" onSubmit={handleSubmit} noValidate data-testid="task-form">
      <h2>{editingTask ? 'Edit task' : 'Add a new task'}</h2>
      <label htmlFor="title">Title *</label>
      <input id="title" name="title" value={form.title} onChange={update('title')} placeholder="e.g. Prepare viva slides"
        maxLength={120} aria-invalid={Boolean(errors.title)} />
      {errors.title && <p className="field-error" data-testid="title-error">{errors.title}</p>}

      <label htmlFor="description">Description</label>
      <textarea id="description" name="description" rows={3} value={form.description} onChange={update('description')}
        placeholder="Optional details" />
      {errors.description && <p className="field-error" data-testid="description-error">{errors.description}</p>}

      <div className="row">
        <div>
          <label htmlFor="priority">Priority</label>
          <select id="priority" name="priority" value={form.priority} onChange={update('priority')}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </div>
        <div>
          <label htmlFor="status">Status</label>
          <select id="status" name="status" value={form.status} onChange={update('status')}>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      <div className="actions">
        <button type="submit" className="btn primary" id="submit-task" disabled={submitting}>
          {submitting ? 'Saving...' : editingTask ? 'Save changes' : 'Add task'}
        </button>
        {editingTask && (
          <button type="button" className="btn" id="cancel-edit" onClick={onCancel}>Cancel</button>
        )}
      </div>
    </form>
  );
}
