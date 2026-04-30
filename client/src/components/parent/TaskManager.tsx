import { useState, useEffect } from 'react';

interface Task {
  id: string;
  title: string;
  description?: string;
  subject_name?: string;
  indicator_name?: string;
  ability_indicator_id?: string;
  reward: number;
  type: string;
  frequency: string;
  status: '待完成' | '进行中' | '已完成' | '已取消';
  due_date?: string;
}

interface AbilityIndicator {
  id: string;
  name: string;
  subject_id: string;
}

function TaskManager() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [indicators, setIndicators] = useState<AbilityIndicator[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    ability_indicator_id: '',
    reward: 10,
    type: '日常',
    frequency: '一次性',
    status: '待完成',
    due_date: '',
  });

  const fetchTasks = async () => {
    try {
      const res = await fetch('/api/tasks');
      const data = await res.json();
      setTasks(data);
    } catch (error) {
      console.error('Failed to fetch tasks:', error);
    }
  };

  const fetchIndicators = async () => {
    try {
      const res = await fetch('/api/ability-indicators');
      const data = await res.json();
      setIndicators(data);
    } catch (error) {
      console.error('Failed to fetch indicators:', error);
    }
  };

  useEffect(() => {
    fetchTasks();
    fetchIndicators();
  }, []);

  const openModal = (task?: Task) => {
    if (task) {
      setEditingTask(task);
      setFormData({
        title: task.title,
        description: task.description || '',
        ability_indicator_id: task.ability_indicator_id || '',
        reward: task.reward,
        type: task.type,
        frequency: task.frequency,
        status: task.status,
        due_date: task.due_date || '',
      });
    } else {
      setEditingTask(null);
      setFormData({
        title: '',
        description: '',
        ability_indicator_id: '',
        reward: 10,
        type: '日常',
        frequency: '一次性',
        status: '待完成',
        due_date: '',
      });
    }
    setShowAddModal(true);
  };

  const handleSubmit = async () => {
    try {
      const url = editingTask ? `/api/tasks/${editingTask.id}` : '/api/tasks';
      const method = editingTask ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        fetchTasks();
        setShowAddModal(false);
      }
    } catch (error) {
      console.error('Failed to save task:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个任务吗？')) return;

    try {
      await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
      fetchTasks();
    } catch (error) {
      console.error('Failed to delete task:', error);
    }
  };

  return (
    <div className="card">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-semibold text-slate-900">任务管理</h2>
        <button onClick={() => openModal()} className="btn-primary">
          添加任务
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="text-left py-3 text-sm font-medium text-slate-600">标题</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600">关联指标</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600">奖励</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600">类型</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600">频率</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600">状态</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600">操作</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="py-3 text-slate-900">{task.title}</td>
                <td className="py-3 text-slate-600">{task.indicator_name || '-'}</td>
                <td className="py-3 text-slate-600">+{task.reward} 经验值</td>
                <td className="py-3">
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                    {task.type}
                  </span>
                </td>
                <td className="py-3 text-slate-600">{task.frequency}</td>
                <td className="py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    task.status === '已完成' ? 'bg-emerald-100 text-emerald-700' :
                    task.status === '待完成' ? 'bg-amber-100 text-amber-700' :
                    'bg-slate-100 text-slate-700'
                  }`}>
                    {task.status}
                  </span>
                </td>
                <td className="py-3">
                  <div className="flex gap-2">
                    <button
                      onClick={() => openModal(task)}
                      className="text-sm text-slate-600 hover:text-slate-900"
                    >
                      编辑
                    </button>
                    <button
                      onClick={() => handleDelete(task.id)}
                      className="text-sm text-red-600 hover:text-red-800"
                    >
                      删除
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">
              {editingTask ? '编辑任务' : '添加任务'}
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">任务标题</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="如：完成数学计算练习"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">任务描述</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="任务详细说明"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">关联能力指标</label>
                <select
                  value={formData.ability_indicator_id}
                  onChange={(e) => setFormData({ ...formData, ability_indicator_id: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">不关联</option>
                  {indicators.map((indicator) => (
                    <option key={indicator.id} value={indicator.id}>
                      {indicator.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">经验值奖励</label>
                <input
                  type="number"
                  value={formData.reward}
                  onChange={(e) => setFormData({ ...formData, reward: parseInt(e.target.value) })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">任务类型</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="日常">日常</option>
                  <option value="挑战">挑战</option>
                  <option value="假期">假期</option>
                  <option value="其他">其他</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">执行频率</label>
                <select
                  value={formData.frequency}
                  onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="一次性">一次性</option>
                  <option value="每日">每日</option>
                  <option value="每周">每周</option>
                  <option value="每月">每月</option>
                </select>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleSubmit}
                  className="btn-primary flex-1"
                >
                  保存
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TaskManager;
