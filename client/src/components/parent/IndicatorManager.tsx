import { useState, useEffect } from 'react';

interface AbilityIndicator {
  id: string;
  name: string;
  initial: number;
  current: number;
  target: number;
  level: number;
  unit?: string;
  description?: string;
  subject_id: string;
}

function IndicatorManager() {
  const [indicators, setIndicators] = useState<AbilityIndicator[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingIndicator, setEditingIndicator] = useState<AbilityIndicator | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    initial: 0,
    current: 0,
    target: 100,
    level: 1,
    unit: '',
    description: '',
    subject_id: '',
  });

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
    fetchIndicators();
  }, []);

  const openModal = (indicator?: AbilityIndicator) => {
    if (indicator) {
      setEditingIndicator(indicator);
      setFormData({
        name: indicator.name,
        initial: indicator.initial,
        current: indicator.current,
        target: indicator.target,
        level: indicator.level,
        unit: indicator.unit || '',
        description: indicator.description || '',
        subject_id: indicator.subject_id,
      });
    } else {
      setEditingIndicator(null);
      setFormData({
        name: '',
        initial: 0,
        current: 0,
        target: 100,
        level: 1,
        unit: '',
        description: '',
        subject_id: '',
      });
    }
    setShowAddModal(true);
  };

  const handleSubmit = async () => {
    try {
      const url = editingIndicator
        ? `/api/ability-indicators/${editingIndicator.id}`
        : '/api/ability-indicators';
      const method = editingIndicator ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        fetchIndicators();
        setShowAddModal(false);
      }
    } catch (error) {
      console.error('Failed to save indicator:', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('确定要删除这个能力指标吗？')) return;

    try {
      await fetch(`/api/ability-indicators/${id}`, { method: 'DELETE' });
      fetchIndicators();
    } catch (error) {
      console.error('Failed to delete indicator:', error);
    }
  };

  return (
    <div className="card">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-lg font-semibold text-slate-900">能力指标管理</h2>
        <button onClick={() => openModal()} className="btn-primary">
          添加指标
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="text-left py-3 text-sm font-medium text-slate-600">名称</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600">初始值</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600">当前值</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600">目标值</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600">等级</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600 w-48">进度</th>
              <th className="text-left py-3 text-sm font-medium text-slate-600">操作</th>
            </tr>
          </thead>
          <tbody>
            {indicators.map((indicator) => (
              <tr key={indicator.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="py-3 text-slate-900">{indicator.name}</td>
                <td className="py-3 text-slate-600">{indicator.initial}</td>
                <td className="py-3 text-slate-900 font-medium">{indicator.current}</td>
                <td className="py-3 text-slate-600">{indicator.target}</td>
                <td className="py-3">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                    Lv.{indicator.level}
                  </span>
                </td>
                <td className="py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-slate-100 rounded-full h-2">
                      <div
                        className="bg-blue-500 h-2 rounded-full transition-all"
                        style={{ width: `${Math.min((indicator.current / indicator.target) * 100, 100)}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-500 w-12">
                      {Math.round((indicator.current / indicator.target) * 100)}%
                    </span>
                  </div>
                </td>
                <td className="py-3">
                  <div className="flex gap-2">
                    <button
                      onClick={() => openModal(indicator)}
                      className="text-sm text-slate-600 hover:text-slate-900"
                    >
                      编辑
                    </button>
                    <button
                      onClick={() => handleDelete(indicator.id)}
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
              {editingIndicator ? '编辑能力指标' : '添加能力指标'}
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">名称</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="如：识字量"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">初始值</label>
                  <input
                    type="number"
                    value={formData.initial}
                    onChange={(e) => setFormData({ ...formData, initial: parseFloat(e.target.value) })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">当前值</label>
                  <input
                    type="number"
                    value={formData.current}
                    onChange={(e) => setFormData({ ...formData, current: parseFloat(e.target.value) })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">目标值</label>
                  <input
                    type="number"
                    value={formData.target}
                    onChange={(e) => setFormData({ ...formData, target: parseFloat(e.target.value) })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">单位</label>
                <input
                  type="text"
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="如：字、题、分钟"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">描述</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="如：小学毕业应掌握的字词量"
                />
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

export default IndicatorManager;
