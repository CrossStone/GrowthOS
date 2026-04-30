import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';

interface OverviewStats {
  totalIndicators: number;
  avgProgress: number;
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
}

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
  subject_name?: string;
  subject_category?: string;
  progressPercent: number;
}

interface Subject {
  id: string;
  name: string;
  category?: string;
  parent_id?: string;
  children?: Subject[];
}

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

interface GrowthCurve {
  date: string;
  value: number;
}

function ParentDashboard() {
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [indicators, setIndicators] = useState<AbilityIndicator[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [selectedIndicator, setSelectedIndicator] = useState<string | null>(null);
  const [curveData, setCurveData] = useState<GrowthCurve[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'indicators' | 'tasks' | 'goals' | 'statistics'>('overview');
  const [goalSubTab, setGoalSubTab] = useState<'tree' | 'matrix'>('tree');
  const [matrixData, setMatrixData] = useState<any>(null);
  const [selectedGoalForMatrix, setSelectedGoalForMatrix] = useState<string | null>(null);
  const [showMatrixEditModal, setShowMatrixEditModal] = useState(false);
  const [editingMatrixGoal, setEditingMatrixGoal] = useState<any>(null);
  const [matrixEditForm, setMatrixEditForm] = useState<Record<string, number>>({});

  // Indicator form state
  const [showIndicatorModal, setShowIndicatorModal] = useState(false);
  const [editingIndicator, setEditingIndicator] = useState<AbilityIndicator | null>(null);
  const [indicatorForm, setIndicatorForm] = useState({
    name: '',
    initial: 0,
    current: 0,
    target: 100,
    level: 1,
    unit: '',
    description: '',
    subject_id: '',
  });

  // Task form state
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    ability_indicator_id: '',
    reward: 10,
    type: '日常',
    frequency: '一次性',
    status: '待完成',
    due_date: '',
  });

  // Goal form state
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalForm, setGoalForm] = useState({
    name: '',
    type: '年级',
    grade: '',
    semester: '',
    period: '',
    target_date: '',
    parent_id: '',
  });

  const fetchOverview = async () => {
    try {
      const res = await fetch('/api/stats/overview');
      const data = await res.json();
      setOverview(data);
    } catch (error) {
      console.error('Failed to fetch overview:', error);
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

  const fetchSubjects = async () => {
    try {
      const res = await fetch('/api/subjects');
      const data = await res.json();
      setSubjects(data);
    } catch (error) {
      console.error('Failed to fetch subjects:', error);
    }
  };

  // 从数据库的科目树提取排序顺序
  const getSubjectOrder = (): string[] => {
    const order: string[] = [];
    const flatten = (list: Subject[]) => {
      for (const s of list) {
        order.push(s.name);
        if (s.children) flatten(s.children);
      }
    };
    flatten(subjects);
    return order;
  };

  // 按科目排序分组
  const sortBySubject = (keys: string[]) => {
    const order = getSubjectOrder();
    return [...keys].sort((a, b) => {
      const ai = order.indexOf(a);
      const bi = order.indexOf(b);
      if (ai === -1 && bi === -1) return a.localeCompare(b);
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });
  };

  const fetchTasks = async () => {
    try {
      const res = await fetch('/api/tasks');
      const data = await res.json();
      setTasks(data);
    } catch (error) {
      console.error('Failed to fetch tasks:', error);
    }
  };

  const fetchGoals = async () => {
    try {
      const res = await fetch('/api/goals');
      const data = await res.json();
      setGoals(data);
    } catch (error) {
      console.error('Failed to fetch goals:', error);
    }
  };

  const fetchMatrix = async (goalId?: string) => {
    try {
      const url = goalId ? `/api/goal-indicators/matrix?root_goal_id=${goalId}` : '/api/goal-indicators/matrix';
      const res = await fetch(url);
      const data = await res.json();
      setMatrixData(data);
    } catch (error) {
      console.error('Failed to fetch matrix:', error);
    }
  };

  const handleEditMatrix = (goal: any) => {
    setEditingMatrixGoal(goal);
    const form: Record<string, number> = {};
    if (goal.indicators) {
      Object.entries(goal.indicators).forEach(([indId, ind]: [string, any]) => {
        form[indId] = ind.stageTarget || ind.target || 0;
      });
    }
    setMatrixEditForm(form);
    setShowMatrixEditModal(true);
  };

  const handleSaveMatrix = async () => {
    if (!editingMatrixGoal) return;

    try {
      const targets = Object.entries(matrixEditForm).map(([indicator_id, stage_target]) => ({
        indicator_id,
        stage_target,
      }));

      await fetch('/api/goal-indicators/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal_id: editingMatrixGoal.goalId,
          targets,
        }),
      });

      fetchMatrix(selectedGoalForMatrix || undefined);
      setShowMatrixEditModal(false);
    } catch (error) {
      console.error('Failed to save matrix:', error);
    }
  };

  const handleDeleteMatrixCell = async (goalId: string, indicatorId: string) => {
    try {
      await fetch(`/api/goal-indicators/${goalId}/${indicatorId}`, { method: 'DELETE' });
      fetchMatrix(selectedGoalForMatrix || undefined);
    } catch (error) {
      console.error('Failed to delete matrix cell:', error);
    }
  };

  const fetchCurve = async (indicatorId: string) => {
    try {
      const res = await fetch(`/api/stats/curve/${indicatorId}`);
      const data = await res.json();
      setCurveData(data);
    } catch (error) {
      console.error('Failed to fetch curve:', error);
    }
  };

  useEffect(() => {
    fetchOverview();
    fetchIndicators();
    fetchSubjects();
    fetchTasks();
    fetchGoals();
  }, []);

  const handleIndicatorClick = async (indicatorId: string) => {
    setSelectedIndicator(indicatorId);
    setActiveTab('statistics');
    await fetchCurve(indicatorId);
  };

  // Indicator CRUD
  const openIndicatorModal = (indicator?: AbilityIndicator) => {
    if (indicator) {
      setEditingIndicator(indicator);
      setIndicatorForm({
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
      setIndicatorForm({
        name: '',
        initial: 0,
        current: 0,
        target: 100,
        level: 1,
        unit: '',
        description: '',
        subject_id: subjects[0]?.id || '',
      });
    }
    setShowIndicatorModal(true);
  };

  const handleIndicatorSubmit = async () => {
    try {
      const url = editingIndicator
        ? `/api/ability-indicators/${editingIndicator.id}`
        : '/api/ability-indicators';
      const method = editingIndicator ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(indicatorForm),
      });

      if (res.ok) {
        fetchIndicators();
        fetchOverview();
        setShowIndicatorModal(false);
      }
    } catch (error) {
      console.error('Failed to save indicator:', error);
    }
  };

  const handleIndicatorDelete = async (id: string) => {
    if (!confirm('确定要删除这个能力指标吗？')) return;

    try {
      await fetch(`/api/ability-indicators/${id}`, { method: 'DELETE' });
      fetchIndicators();
      fetchOverview();
    } catch (error) {
      console.error('Failed to delete indicator:', error);
    }
  };

  // Task CRUD
  const openTaskModal = (task?: Task) => {
    if (task) {
      setEditingTask(task);
      setTaskForm({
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
      setTaskForm({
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
    setShowTaskModal(true);
  };

  const handleTaskSubmit = async () => {
    try {
      const url = editingTask ? `/api/tasks/${editingTask.id}` : '/api/tasks';
      const method = editingTask ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(taskForm),
      });

      if (res.ok) {
        fetchTasks();
        fetchOverview();
        setShowTaskModal(false);
      }
    } catch (error) {
      console.error('Failed to save task:', error);
    }
  };

  const handleTaskDelete = async (id: string) => {
    if (!confirm('确定要删除这个任务吗？')) return;

    try {
      await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
      fetchTasks();
      fetchOverview();
    } catch (error) {
      console.error('Failed to delete task:', error);
    }
  };

  // Goal CRUD
  const openGoalModal = (goal?: Goal) => {
    if (goal) {
      setEditingGoal(goal);
      setGoalForm({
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
      setGoalForm({
        name: '',
        type: '年级',
        grade: '',
        semester: '',
        period: '',
        target_date: '',
        parent_id: '',
      });
    }
    setShowGoalModal(true);
  };

  const handleGoalSubmit = async () => {
    try {
      const url = editingGoal ? `/api/goals/${editingGoal.id}` : '/api/goals';
      const method = editingGoal ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(goalForm),
      });

      if (res.ok) {
        fetchGoals();
        setShowGoalModal(false);
      }
    } catch (error) {
      console.error('Failed to save goal:', error);
    }
  };

  const handleGoalDelete = async (id: string) => {
    if (!confirm('确定要删除这个目标吗？')) return;

    try {
      await fetch(`/api/goals/${id}`, { method: 'DELETE' });
      fetchGoals();
    } catch (error) {
      console.error('Failed to delete goal:', error);
    }
  };

  const tabs = [
    { key: 'overview', label: '概览' },
    { key: 'indicators', label: '能力指标' },
    { key: 'tasks', label: '任务管理' },
    { key: 'goals', label: '目标管理' },
    { key: 'statistics', label: '统计分析' },
  ] as const;

  // Flatten subjects for select options
  const flattenSubjects = (subs: Subject[], prefix = ''): { id: string; name: string }[] => {
    return subs.flatMap(sub => [
      { id: sub.id, name: prefix + sub.name },
      ...flattenSubjects(sub.children || [], prefix + sub.name + ' / ')
    ]);
  };
  const subjectOptions = flattenSubjects(subjects);

  // 渲染目标树形结构
  const renderGoalTree = (goal: Goal, level = 0) => {
    return (
      <div key={goal.id} style={{ marginLeft: `${level * 24}px` }}>
        <div className="flex justify-between items-center py-3 px-4 bg-slate-50 rounded-lg mb-2 hover:bg-slate-100">
          <div className="flex items-center gap-3">
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700">
              {goal.type}
            </span>
            <span className="text-slate-900 font-medium">{goal.name}</span>
            {goal.grade && <span className="text-sm text-slate-400">({goal.grade})</span>}
            {goal.semester && <span className="text-sm text-slate-400">({goal.semester})</span>}
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => openGoalModal(goal)}
              className="text-sm text-slate-600 hover:text-slate-900"
            >
              编辑
            </button>
            <button
              onClick={() => handleGoalDelete(goal.id)}
              className="text-sm text-red-600 hover:text-red-800"
            >
              删除
            </button>
          </div>
        </div>
        {goal.children && goal.children.length > 0 && (
          <div>
            {goal.children.map(child => renderGoalTree(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">家长管理面板</h1>

      {/* 标签页导航 */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-lg w-fit">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === tab.key
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 概览标签页 */}
      {activeTab === 'overview' && (
        <>
          {overview && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="card">
                <p className="text-sm text-slate-500">能力指标</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{overview.totalIndicators}</p>
                <p className="text-xs text-slate-400">总数</p>
              </div>
              <div className="card">
                <p className="text-sm text-slate-500">平均进度</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{overview.avgProgress}%</p>
                <p className="text-xs text-slate-400">整体完成度</p>
              </div>
              <div className="card">
                <p className="text-sm text-slate-500">任务总数</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{overview.totalTasks}</p>
                <p className="text-xs text-slate-400">待完成 + 已完成</p>
              </div>
              <div className="card">
                <p className="text-sm text-slate-500">完成率</p>
                <p className="text-3xl font-bold text-slate-900 mt-1">{overview.completionRate}%</p>
                <p className="text-xs text-slate-400">任务完成比例</p>
              </div>
            </div>
          )}

          <div className="card">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">能力指标列表</h2>
            {(() => {
              // 按科目分组
              const grouped: Record<string, typeof indicators> = {};
              indicators.forEach(ind => {
                const key = ind.subject_name || ind.subject_id;
                if (!grouped[key]) grouped[key] = [];
                grouped[key].push(ind);
              });
              const sortedKeys = sortBySubject(Object.keys(grouped));
              return sortedKeys.map(subjectName => (
                <div key={subjectName} className="mb-6 last:mb-0">
                  <h3 className="text-sm font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded mb-2 first:mt-0">{subjectName}</h3>
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="text-left py-2 text-sm font-medium text-slate-600 w-1/3">名称</th>
                        <th className="text-right py-2 text-sm font-medium text-slate-600 w-24">当前值</th>
                        <th className="text-right py-2 text-sm font-medium text-slate-600 w-24">目标值</th>
                        <th className="text-right py-2 text-sm font-medium text-slate-600 w-72">进度</th>
                        <th className="text-right py-2 text-sm font-medium text-slate-600">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grouped[subjectName].map((indicator) => (
                        <tr key={indicator.id} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="py-2 text-slate-900">{indicator.name}</td>
                          <td className="py-2 text-slate-900 font-medium text-right w-24 pr-3">{indicator.current}</td>
                          <td className="py-2 text-slate-600 text-right w-24">{indicator.target}{indicator.unit || ''}</td>
                          <td className="py-2 w-72 pl-8">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-slate-100 rounded-full h-2">
                                <div
                                  className="bg-blue-500 h-2 rounded-full transition-all"
                                  style={{ width: `${Math.min((indicator.current / indicator.target) * 100, 100)}%` }}
                                />
                              </div>
                              <span className="text-xs text-slate-500">
                                {Math.round((indicator.current / indicator.target) * 100)}%
                              </span>
                            </div>
                          </td>
                          <td className="py-2 text-right">
                            <button
                              onClick={() => handleIndicatorClick(indicator.id)}
                              className="text-sm text-blue-600 hover:text-blue-800"
                        >
                          查看曲线
                        </button>
                      </td>
                    </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ));
            })()}
          </div>

          {selectedIndicator && curveData.length > 0 && (
            <div className="card">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">成长曲线</h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={curveData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" stroke="#64748b" />
                  <YAxis stroke="#64748b" />
                  <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }} />
                  <Legend />
                  <Line type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {indicators.length > 0 && (
            <div className="card">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">能力雷达图</h3>
              <ResponsiveContainer width="100%" height={400}>
                <RadarChart cx="50%" cy="50%" outerRadius="80%" data={indicators}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="name" stroke="#64748b" />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#64748b" />
                  <Radar name="当前值" dataKey="current" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
                  <Radar name="目标值" dataKey="target" stroke="#10b981" fill="#10b981" fillOpacity={0.1} />
                  <Legend />
                  <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}

      {/* 能力指标标签页 */}
      {activeTab === 'indicators' && (
        <div className="card">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold text-slate-900">能力指标管理</h2>
            <button onClick={() => openIndicatorModal()} className="btn-primary">
              添加指标
            </button>
          </div>
          {(() => {
            const grouped: Record<string, typeof indicators> = {};
            indicators.forEach(ind => {
              const key = ind.subject_name || ind.subject_id;
              if (!grouped[key]) grouped[key] = [];
              grouped[key].push(ind);
            });
            const sortedKeys = sortBySubject(Object.keys(grouped));
            return sortedKeys.map(subjectName => (
              <div key={subjectName} className="mb-6 last:mb-0">
                <h3 className="text-sm font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded mb-2 first:mt-0">{subjectName}</h3>
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="text-left py-2 text-sm font-medium text-slate-600 w-1/4">名称</th>
                      <th className="text-right py-2 text-sm font-medium text-slate-600 w-20">初始值</th>
                      <th className="text-right py-2 text-sm font-medium text-slate-600 w-20">当前值</th>
                      <th className="text-right py-2 text-sm font-medium text-slate-600 w-20">目标值</th>
                      <th className="text-right py-2 text-sm font-medium text-slate-600 w-20">单位</th>
                      <th className="text-right py-2 text-sm font-medium text-slate-600">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grouped[subjectName].map((indicator) => (
                      <tr key={indicator.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="py-2 text-slate-900">{indicator.name}</td>
                        <td className="py-2 text-slate-600 text-right">{indicator.initial}</td>
                        <td className="py-2 text-slate-900 font-medium text-right">{indicator.current}</td>
                        <td className="py-2 text-slate-600 text-right">{indicator.target}</td>
                        <td className="py-2 text-slate-500 text-sm text-right">{indicator.unit || '-'}</td>
                        <td className="py-2 text-right">
                          <div className="flex gap-3 justify-end">
                            <button onClick={() => openIndicatorModal(indicator)} className="text-sm text-slate-600 hover:text-slate-900">编辑</button>
                            <button onClick={() => handleIndicatorDelete(indicator.id)} className="text-sm text-red-600 hover:text-red-800">删除</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ));
          })()}
        </div>
      )}

      {/* 任务管理标签页 */}
      {activeTab === 'tasks' && (
        <div className="card">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold text-slate-900">任务管理</h2>
            <button onClick={() => openTaskModal()} className="btn-primary">
              添加任务
            </button>
          </div>
          {tasks.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              暂无任务，添加第一个任务吧！
            </div>
          ) : (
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
                        <div className="flex gap-3">
                          <button
                            onClick={() => openTaskModal(task)}
                            className="text-sm text-slate-600 hover:text-slate-900"
                          >
                            编辑
                          </button>
                          <button
                            onClick={() => handleTaskDelete(task.id)}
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
          )}
        </div>
      )}

      {/* 目标管理标签页 */}
      {activeTab === 'goals' && (
        <div className="space-y-4">
          {/* 目标子标签页 */}
          <div className="flex gap-1 bg-slate-100 p-1 rounded-lg w-fit">
            <button
              onClick={() => { setGoalSubTab('tree'); }}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
                goalSubTab === 'tree'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              目标树
            </button>
            <button
              onClick={() => { setGoalSubTab('matrix'); fetchMatrix(); }}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
                goalSubTab === 'matrix'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              目标矩阵
            </button>
          </div>

          {/* 目标树视图 */}
          {goalSubTab === 'tree' && (
            <div className="card">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-semibold text-slate-900">目标管理</h2>
                <button onClick={() => openGoalModal()} className="btn-primary">
                  添加目标
                </button>
              </div>
              {goals.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  暂无目标，添加第一个目标吧！
                </div>
              ) : (
                <div className="space-y-2">
                  {goals.map((goal) => renderGoalTree(goal))}
                </div>
              )}
            </div>
          )}

          {/* 目标矩阵视图 (时间阶段 × 能力指标) */}
          {goalSubTab === 'matrix' && matrixData && (
            <div className="card">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-lg font-semibold text-slate-900">目标矩阵（时间阶段 × 能力指标）</h2>
                <select
                  value={selectedGoalForMatrix || ''}
                  onChange={(e) => { setSelectedGoalForMatrix(e.target.value || null); fetchMatrix(e.target.value || undefined); }}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">查看全部目标</option>
                  {matrixData?.goals?.map((g: any) => (
                    <option key={g.goalId} value={g.goalId}>{g.goalName}</option>
                  ))}
                </select>
              </div>

              {/* 按科目分组显示矩阵 */}
              <>
                {sortBySubject(matrixData.subjectOrder || Object.keys(matrixData.subjectGroups || {})).map((category: string) => {
                  const inds = matrixData.subjectGroups?.[category] || [];
                  if (inds.length === 0) return null;
                  return (
                    <div key={category} className="mb-8">
                      <h3 className="text-sm font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded mb-3">{category}</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="bg-slate-50">
                              <th className="text-left py-2 px-3 font-medium text-slate-600 sticky left-0 bg-slate-50 min-w-[160px]">指标 \ 阶段</th>
                              {matrixData.goals?.filter((g: any) =>
                                !selectedGoalForMatrix || g.goalId === selectedGoalForMatrix
                              ).map((goal: any) => (
                                <th key={goal.goalId} className="text-center py-2 px-3 font-medium text-slate-600 min-w-[120px]">
                                  <div className="text-xs">{goal.goalName}</div>
                                  <div className="text-xs text-slate-400">
                                    {goal.goalGrade || ''}{goal.goalSemester || ''}
                                  </div>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {inds.map((ind: any) => (
                              <tr key={ind.id} className="border-t border-slate-100 hover:bg-slate-50">
                                <td className="py-2 px-3 sticky left-0 bg-white">
                                  <div className="font-medium text-slate-800">{ind.name}</div>
                                  <div className="text-xs text-slate-400">
                                    {ind.unit ? `(${ind.unit})` : ''}
                                  </div>
                                </td>
                                {matrixData.goals?.filter((g: any) =>
                                  !selectedGoalForMatrix || g.goalId === selectedGoalForMatrix
                                ).map((goal: any) => {
                                  const cell = goal.indicators?.[ind.id];
                                  return (
                                    <td key={goal.goalId} className="py-2 px-3 text-center">
                                      {cell?.hasTarget ? (
                                        <div className="space-y-1">
                                          <div className="text-xs text-slate-600">
                                            {cell.current}/{cell.stageTarget}
                                          </div>
                                          <div className="w-full bg-slate-200 rounded-full h-1.5">
                                            <div
                                              className={`h-1.5 rounded-full transition-all ${
                                                cell.progress >= 100 ? 'bg-emerald-500' :
                                                cell.progress >= 50 ? 'bg-blue-500' : 'bg-amber-500'
                                              }`}
                                              style={{ width: `${Math.min(cell.progress, 100)}%` }}
                                            />
                                          </div>
                                          <div className="flex justify-center gap-1">
                                            <button
                                              onClick={() => handleEditMatrix(goal)}
                                              className="text-xs text-blue-600 hover:text-blue-800"
                                            >
                                              编辑
                                            </button>
                                            <button
                                              onClick={() => handleDeleteMatrixCell(goal.goalId, ind.id)}
                                              className="text-xs text-red-600 hover:text-red-800"
                                            >
                                              删除
                                            </button>
                                          </div>
                                        </div>
                                      ) : (
                                        <button
                                          onClick={() => {
                                            handleEditMatrix({ ...goal, indicators: { ...goal.indicators, [ind.id]: { ...ind, hasTarget: true, stageTarget: ind.target } } });
                                          }}
                                          className="text-xs text-slate-400 hover:text-blue-600"
                                        >
                                          + 添加
                                        </button>
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}

                {(!matrixData || (matrixData.subjectOrder || []).length === 0) && (
                  <div className="text-center py-12 text-slate-400">
                    暂无能力指标数据
                  </div>
                )}
              </>
            </div>
          )}

          {/* 矩阵编辑弹窗 */}
          {showMatrixEditModal && editingMatrixGoal && matrixData && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-white rounded-xl p-6 max-w-2xl w-full mx-4 shadow-xl max-h-[80vh] overflow-y-auto">
                <h3 className="text-lg font-semibold text-slate-900 mb-2">
                  设置阶段性目标
                </h3>
                <p className="text-sm text-slate-500 mb-4">
                  {editingMatrixGoal.goalName} - 各能力指标的阶段目标值
                </p>

                <div className="space-y-4">
                  {(() => {
                    const allInds = (matrixData.indicators || []).filter((ind: any) => ind.id in matrixEditForm);
                    const grouped: Record<string, typeof allInds> = {};
                    for (const ind of allInds) {
                      const key = ind.subjectName || '其他';
                      if (!grouped[key]) grouped[key] = [];
                      grouped[key].push(ind);
                    }
                    const orderedKeys = sortBySubject(
                      (matrixData.subjectOrder || []).filter((s: string) => s in grouped)
                    );
                    const extraKeys = sortBySubject(Object.keys(grouped).filter(k => !(matrixData.subjectOrder || []).includes(k)));
                    const sortedGroups = [...orderedKeys, ...extraKeys];
                    return sortedGroups.map((groupName) => (
                      <div key={groupName}>
                        <h4 className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded mb-2">{groupName}</h4>
                        <div className="space-y-3">
                          {grouped[groupName].map((ind: any) => (
                            <div key={ind.id} className="flex items-center gap-4 pl-4">
                              <div className="flex-1">
                                <span className="text-slate-900 font-medium">{ind.name}</span>
                                <span className="text-slate-400 text-sm ml-2">
                                  (当前: {ind.current} / 终极目标: {ind.target} {ind.unit})
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  value={matrixEditForm[ind.id]}
                                  onChange={(e) => setMatrixEditForm({ ...matrixEditForm, [ind.id]: parseFloat(e.target.value) || 0 })}
                                  className="w-24 border border-slate-300 rounded-lg px-3 py-2 text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <span className="text-slate-500 text-sm">{ind.unit}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ));
                  })()}
                </div>

                <div className="flex gap-3 pt-6 mt-6 border-t border-slate-200">
                  <button
                    onClick={() => setShowMatrixEditModal(false)}
                    className="flex-1 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleSaveMatrix}
                    className="btn-primary flex-1"
                  >
                    保存
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 统计分析标签页 */}
      {activeTab === 'statistics' && (
        <div className="space-y-6">
          {curveData.length > 0 && (
            <div className="card">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">成长曲线</h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={curveData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" stroke="#64748b" />
                  <YAxis stroke="#64748b" />
                  <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }} />
                  <Line type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {indicators.length > 0 && (
            <div className="card">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">能力雷达图</h3>
              <ResponsiveContainer width="100%" height={400}>
                <RadarChart cx="50%" cy="50%" outerRadius="80%" data={indicators}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="name" stroke="#64748b" />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#64748b" />
                  <Radar name="当前值" dataKey="current" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
                  <Radar name="目标值" dataKey="target" stroke="#10b981" fill="#10b981" fillOpacity={0.1} />
                  <Legend />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* 添加/编辑指标模态框 */}
      {showIndicatorModal && (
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
                  value={indicatorForm.name}
                  onChange={(e) => setIndicatorForm({ ...indicatorForm, name: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="如：识字量"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">关联科目</label>
                <select
                  value={indicatorForm.subject_id}
                  onChange={(e) => setIndicatorForm({ ...indicatorForm, subject_id: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">选择科目</option>
                  {subjectOptions.map(sub => (
                    <option key={sub.id} value={sub.id}>{sub.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">初始值</label>
                  <input
                    type="number"
                    value={indicatorForm.initial}
                    onChange={(e) => setIndicatorForm({ ...indicatorForm, initial: parseFloat(e.target.value) || 0 })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">当前值</label>
                  <input
                    type="number"
                    value={indicatorForm.current}
                    onChange={(e) => setIndicatorForm({ ...indicatorForm, current: parseFloat(e.target.value) || 0 })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">目标值</label>
                  <input
                    type="number"
                    value={indicatorForm.target}
                    onChange={(e) => setIndicatorForm({ ...indicatorForm, target: parseFloat(e.target.value) || 0 })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">单位</label>
                <input
                  type="text"
                  value={indicatorForm.unit}
                  onChange={(e) => setIndicatorForm({ ...indicatorForm, unit: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="如：字、题、分钟"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">描述</label>
                <textarea
                  value={indicatorForm.description}
                  onChange={(e) => setIndicatorForm({ ...indicatorForm, description: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={2}
                  placeholder="如：小学毕业应掌握的字词量"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowIndicatorModal(false)}
                  className="flex-1 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleIndicatorSubmit}
                  className="btn-primary flex-1"
                >
                  保存
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 添加/编辑目标模态框 */}
      {showGoalModal && (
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
                  value={goalForm.name}
                  onChange={(e) => setGoalForm({ ...goalForm, name: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="如：考上理想大学"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">目标类型</label>
                <select
                  value={goalForm.type}
                  onChange={(e) => setGoalForm({ ...goalForm, type: e.target.value })}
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

              {goalForm.type === '年级' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">年级</label>
                  <input
                    type="text"
                    value={goalForm.grade}
                    onChange={(e) => setGoalForm({ ...goalForm, grade: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="如：一年级"
                  />
                </div>
              )}

              {goalForm.type === '学期' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">学期</label>
                  <input
                    type="text"
                    value={goalForm.semester}
                    onChange={(e) => setGoalForm({ ...goalForm, semester: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="如：上学期"
                  />
                </div>
              )}

              {goalForm.type === '假期' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">假期</label>
                  <input
                    type="text"
                    value={goalForm.period}
                    onChange={(e) => setGoalForm({ ...goalForm, period: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="如：暑假"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">截止日期</label>
                <input
                  type="date"
                  value={goalForm.target_date}
                  onChange={(e) => setGoalForm({ ...goalForm, target_date: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowGoalModal(false)}
                  className="flex-1 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleGoalSubmit}
                  className="btn-primary flex-1"
                >
                  保存
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 添加/编辑任务模态框 */}
      {showTaskModal && (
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
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="如：完成数学计算练习"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">任务描述</label>
                <textarea
                  value={taskForm.description}
                  onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={2}
                  placeholder="任务详细说明"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">关联能力指标</label>
                <select
                  value={taskForm.ability_indicator_id}
                  onChange={(e) => setTaskForm({ ...taskForm, ability_indicator_id: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">不关联</option>
                  {indicators.map(ind => (
                    <option key={ind.id} value={ind.id}>{ind.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">经验值奖励</label>
                  <input
                    type="number"
                    value={taskForm.reward}
                    onChange={(e) => setTaskForm({ ...taskForm, reward: parseInt(e.target.value) || 0 })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">任务类型</label>
                  <select
                    value={taskForm.type}
                    onChange={(e) => setTaskForm({ ...taskForm, type: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="日常">日常</option>
                    <option value="挑战">挑战</option>
                    <option value="假期">假期</option>
                    <option value="其他">其他</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">执行频率</label>
                  <select
                    value={taskForm.frequency}
                    onChange={(e) => setTaskForm({ ...taskForm, frequency: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="一次性">一次性</option>
                    <option value="每日">每日</option>
                    <option value="每周">每周</option>
                    <option value="每月">每月</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">截止日期</label>
                  <input
                    type="date"
                    value={taskForm.due_date}
                    onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowTaskModal(false)}
                  className="flex-1 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleTaskSubmit}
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

export default ParentDashboard;
