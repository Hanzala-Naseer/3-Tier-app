import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import StatsBar from './components/StatsBar';
import TaskForm from './components/TaskForm';
import TaskItem from './components/TaskItem';

const FILTERS = ['all', 'pending', 'completed'];

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState({ total: 0, completed: 0, pending: 0 });
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingTask, setEditingTask] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [list, s] = await Promise.all([api.listTasks(filter), api.getStats()]);
      setTasks(list);
      setStats(s);
      setError('');
    } catch (err) {
      setError(`Could not load tasks. ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  const handleSubmit = async (data) => {
    setSubmitting(true);
    try {
      if (editingTask) {
        await api.updateTask(editingTask._id, data);
        setEditingTask(null);
        flash('Task updated');
      } else {
        await api.createTask(data);
        flash('Task created');
      }
      setError('');
      await refresh();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (task) => {
    try {
      await api.updateTask(task._id, { status: task.status === 'completed' ? 'pending' : 'completed' });
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (task) => {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    try {
      await api.deleteTask(task._id);
      if (editingTask?._id === task._id) setEditingTask(null);
      flash('Task deleted');
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  };

  let content;
  if (loading && tasks.length === 0) {
    content = <p className="state" data-testid="loading">Loading tasks...</p>;
  } else if (tasks.length === 0) {
    content = (
      <p className="state" data-testid="empty-state">
        {filter === 'all' ? 'No tasks yet. Add your first task!' : `No ${filter} tasks.`}
      </p>
    );
  } else {
    content = (
      <ul className="task-list" data-testid="task-list">
        {tasks.map((task) => (
          <TaskItem key={task._id} task={task} onToggle={handleToggle} onEdit={setEditingTask} onDelete={handleDelete} />
        ))}
      </ul>
    );
  }

  return (
    <div className="container">
      <header className="header">
        <h1>Task Manager</h1>
        <p>Three-tier DevSecOps demo: React &rarr; Express API &rarr; MongoDB</p>
      </header>

      <StatsBar stats={stats} />

      {error && <div className="alert error" role="alert" data-testid="error-message">{error}</div>}
      {notice && <div className="alert success" role="status" data-testid="notice">{notice}</div>}

      <main className="layout">
        <TaskForm editingTask={editingTask} onSubmit={handleSubmit} onCancel={() => setEditingTask(null)} submitting={submitting} />

        <section className="card">
          <div className="list-header">
            <h2>Tasks</h2>
            <div className="filters" role="group" aria-label="Filter tasks">
              {FILTERS.map((f) => (
                <button key={f} type="button" id={`filter-${f}`} className={`btn small ${filter === f ? 'active' : ''}`}
                  aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {f[0].toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>
          </div>
          {content}
        </section>
      </main>

      <footer className="footer">Hanzala Naseer &middot; DevOps for Cloud Computing &middot; COMSATS University Islamabad, Wah Campus</footer>
    </div>
  );
}
