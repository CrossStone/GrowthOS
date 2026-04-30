import { useState, useEffect } from 'react';

interface Goal {
  id: string;
  name: string;
  type: string;
  grade?: string;
  semester?: string;
  period?: string;
  target_date?: string;
  parent_id?: string;
  children?: Goal[];
}

function GoalManager() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: '年级',
    grade: '',
    semester: '',
    period: '',
    target_date: '',
    parent_id: '',
  });

  const fetchGoals = async () => {
    try {
      const res = await fetch('/api/goals');
      const data = await res.json();
      setGoals(data);
    } catch (error) {
      console.error('Failed to fetch goals:', error);
    }
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  const openModal = (goal?: Goal) => {
    if (goal) {
      setEditingGoal(goal);
      setFormData({
        name: goal.name,
        type: goal.type,
        grade: goal.grade || '',
        semester: goal.semester || '',
        period: goal.period || '',
        target_date: goal.target_date || '',
        parent_id: goal.parent_id || '',
      });
    } else {
      setEditingGoal(null);
      setFormData({
        name: '',
        type: '年级',
        grade: '',
        semester: '',
        period: '',
        target_date: '',
        parent_id: '',
      });
    }
    setShowAddModal(true);
  };

  const handleSubmit = async () => {
    try {
      const url = editingGoal ? `/api/goals/${editingGoal.id}` : '/api/goals';
      const method = editingGoal ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        fetchGoals();
        setShowAddModal(false);
      }
    } catch (error) {
      console.error('Failed to save goal:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个目标吗？')) return;

    try {
      await fetch(`/api/goals/${id}`, { method: 'DELETE' });
      fetchGoals();
    } catch (error) {
      console.error('Failed to delete goal:', error);
    }
  };

  const renderTree = (items: Goal[], level = 0) => {
    return items.map((goal) => (
      <div key={goal.id} style={{ marginLeft: `${level * 24}px` }}>
        <div className="flex justify-between items-center py-3 px-3 bg-slate-50 rounded-lg mb-2 hover:bg-slate-100">
          <div className="flex items-center gap-3">
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
              {goal.type}
            </span>
            <span className="text-slate-900 font-medium">{goal.name}</span>
            {goal.grade && <span className="text-sm text-slate-400">({goal.grade})</span>}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => openModal(goal)}
              className="text-sm text-slate-600 hover:text-slate-900"
            >
              编辑
            </button>
            <button
              onClick={() => handleDelete(goal.id)}
              className="text-sm text-red-600 hover:text-red-800"
            >
              删除
            </button>
          </div>
        </div>
        {goal.children && goal.children.length > 0 && (
          <div>{renderTree(goal.children, level + 1)}</div>
        )}
      </div>
    ));
  };

  return (
    <div className="card">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-semibold text-slate-900">目标管理</h2>
        <button onClick={() => openModal()} className="btn-primary">
          添加目标
        </button>
      </div>

      <div className="space-y-2">
        {goals.length === 0 ? (
          <div className="text-center py-8 text-slate-400">
            暂无目标，添加第一个目标吧！
          </div>
        ) : (
          renderTree(goals)
        )}
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">
              {editingGoal ? '编辑目标' : '添加目标'}
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">目标名称</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="如：考上理想大学"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">目标类型</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="工作目标">工作目标</option>
                  <option value="高考">高考</option>
                  <option value="中考">中考</option>
                  <option value="小升初">小升初</option>
                  <option value="年级">年级</option>
                  <option value="学期">学期</option>
                  <option value="假期">假期</option>
                </select>
              </div>

              {formData.type === '年级' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">年级</label>
                  <input
                    type="text"
                    value={formData.grade}
                    onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="如：一年级"
                  />
                </div>
              )}

              {formData.type === '学期' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">学期</label>
                  <input
                    type="text"
                    value={formData.semester}
                    onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="如：上学期"
                  />
                </div>
              )}

              {formData.type === '假期' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">假期</label>
                  <input
                    type="text"
                    value={formData.period}
                    onChange={(e) => setFormData({ ...formData, period: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="如：寒假"
                  />
                </div>
              )}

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

export default GoalManager;
