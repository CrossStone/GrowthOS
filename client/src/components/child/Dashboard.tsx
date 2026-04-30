import { useState, useEffect } from 'react';

interface Task {
  id: string;
  title: string;
  description?: string;
  subject_name?: string;
  indicator_name?: string;
  reward: number;
  type: string;
  frequency: string;
  status: '待完成' | '进行中' | '已完成' | '已取消';
  due_date?: string;
}

interface AbilityIndicator {
  id: string;
  name: string;
  current: number;
  target: number;
  level: number;
  unit?: string;
  progressPercent: number;
}

interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  type: string;
  reward: number;
  unlocked: boolean;
  unlocked_at?: string;
  progress: number;
  isComplete: boolean;
}

interface MotivationData {
  stats: {
    total_tasks: number;
    max_level: number;
    streak_days: number;
    subject_count: number;
  };
  title: string;
  totalRewards: number;
  unlockedCount: number;
  totalAchievements: number;
}

interface StreakData {
  todayTaskCount: number;
  streakDays: number;
  todayCompleted: boolean;
}

interface StageProgress {
  goal: {
    id: string;
    name: string;
    type: string;
    grade?: string;
    semester?: string;
    targetDate?: string;
  };
  indicators: {
    id: string;
    name: string;
    subjectName: string;
    current: number;
    target: number;
    stageTarget: number;
    level: number;
    unit?: string;
    progress: number;
    overallProgress: number;
  }[];
  overallProgress: number;
}

function ChildDashboard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [indicators, setIndicators] = useState<AbilityIndicator[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [motivation, setMotivation] = useState<MotivationData | null>(null);
  const [streak, setStreak] = useState<StreakData | null>(null);
  const [stageProgress, setStageProgress] = useState<StageProgress | null>(null);
  const [showCompleteModal, setShowCompleteModal] = useState<string | null>(null);
  const [showAchievementModal, setShowAchievementModal] = useState(false);
  const [message, setMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [newAchievement, setNewAchievement] = useState<Achievement | null>(null);

  const fetchTasks = async () => {
    try {
      const res = await fetch('/api/tasks?status=待完成');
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

  const fetchAchievements = async () => {
    try {
      const res = await fetch('/api/achievements');
      const data = await res.json();
      setAchievements(data.achievements || []);
    } catch (error) {
      console.error('Failed to fetch achievements:', error);
    }
  };

  const fetchMotivation = async () => {
    try {
      const res = await fetch('/api/achievements/motivation');
      const data = await res.json();
      setMotivation(data);
    } catch (error) {
      console.error('Failed to fetch motivation:', error);
    }
  };

  const fetchStreak = async () => {
    try {
      const res = await fetch('/api/achievements/streak');
      const data = await res.json();
      setStreak(data);
    } catch (error) {
      console.error('Failed to fetch streak:', error);
    }
  };

  const fetchStageProgress = async () => {
    try {
      const res = await fetch('/api/goal-indicators/current-stage');
      const data = await res.json();
      setStageProgress(data);
    } catch (error) {
      console.error('Failed to fetch stage progress:', error);
    }
  };

  useEffect(() => {
    fetchTasks();
    fetchIndicators();
    fetchAchievements();
    fetchMotivation();
    fetchStreak();
    fetchStageProgress();
  }, []);

  const handleComplete = async (taskId: string) => {
    try {
      const res = await fetch(`/api/tasks/${taskId}/complete`, {
        method: 'POST',
      });
      const data = await res.json();

      if (data.error) {
        setMessage(`错误：${data.error}`);
      } else {
        // 检查是否有新成就
        if (data.newAchievements && data.newAchievements.length > 0) {
          setNewAchievement({
            ...data.newAchievements[0],
            icon: data.newAchievements[0].icon || '🎉',
            type: data.newAchievements[0].type,
            reward: data.newAchievements[0].reward || 0,
            unlocked: true,
            progress: 100,
            isComplete: true,
          });
          setShowAchievementModal(true);
        }

        setSuccessMessage(data.message || '任务完成！获得经验值！');
        fetchTasks();
        fetchIndicators();
        fetchAchievements();
        fetchMotivation();
        fetchStreak();
        fetchStageProgress();
        setShowCompleteModal(null);

        setTimeout(() => {
          setSuccessMessage('');
          setMessage('');
        }, 5000);
      }
    } catch (error) {
      console.error('Failed to complete task:', error);
      setMessage('完成任务时出错');
    }
  };

  // 获取等级称号
  const getTitle = () => {
    if (!motivation) return '成长中的小苗';
    const { total_tasks } = motivation.stats;
    if (total_tasks >= 100) return '成长小明星';
    if (total_tasks >= 50) return '自律小达人';
    if (total_tasks >= 30) return '学习小标兵';
    if (total_tasks >= 10) return '努力的小蜜蜂';
    return '成长中的小苗';
  };

  // 获取最高等级
  const getMaxLevel = () => {
    if (!indicators.length) return 0;
    return Math.max(...indicators.map(i => i.level));
  };

  // 已解锁的成就
  const unlockedAchievements = achievements.filter(a => a.unlocked);
  // 进行中的成就
  const inProgressAchievements = achievements.filter(a => !a.unlocked && a.progress > 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">我的成长中心</h1>

      {/* 消息提示 */}
      {message && (
        <div className="card border-red-200 bg-red-50">
          <p className="text-red-700">{message}</p>
        </div>
      )}

      {successMessage && !showAchievementModal && (
        <div className="card border-emerald-200 bg-emerald-50">
          <p className="text-emerald-700">{successMessage}</p>
        </div>
      )}

      {/* 激励面板 */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="card text-center">
          <p className="text-3xl font-bold text-slate-900">{getTitle()}</p>
          <p className="text-sm text-slate-500 mt-1">当前称号</p>
        </div>
        <div className="card text-center">
          <p className="text-3xl font-bold text-slate-900">Lv.{getMaxLevel()}</p>
          <p className="text-sm text-slate-500 mt-1">最高等级</p>
        </div>
        <div className="card text-center">
          <p className="text-3xl font-bold text-slate-900">{streak?.streakDays || 0}</p>
          <p className="text-sm text-slate-500 mt-1">连续完成任务</p>
        </div>
        <div className="card text-center">
          <p className="text-3xl font-bold text-slate-900">{unlockedAchievements.length}</p>
          <p className="text-sm text-slate-500 mt-1">已获成就</p>
        </div>
        <div className="card text-center">
          <p className="text-3xl font-bold text-blue-600">{stageProgress?.overallProgress || 0}%</p>
          <p className="text-sm text-slate-500 mt-1">阶段目标进度</p>
        </div>
      </div>

      {/* 当前阶段进度 */}
      {stageProgress?.goal && (
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">
            当前阶段：{stageProgress.goal.name}
            {stageProgress.goal.targetDate && (
              <span className="text-sm font-normal text-slate-400 ml-2">
                截止：{stageProgress.goal.targetDate}
              </span>
            )}
          </h2>
          <div className="space-y-3">
            {stageProgress.indicators.map((ind) => (
              <div key={ind.id} className="bg-slate-50 rounded-lg p-3">
                <div className="flex justify-between items-center mb-2">
                  <div>
                    <span className="font-medium text-slate-800">{ind.name}</span>
                    <span className="text-xs text-slate-400 ml-2">({ind.subjectName})</span>
                  </div>
                  <span className="text-sm font-medium text-slate-600">
                    {ind.current}/{ind.stageTarget} {ind.unit}
                  </span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-3">
                  <div
                    className={`h-3 rounded-full transition-all ${
                      ind.progress >= 100 ? 'bg-emerald-500' :
                      ind.progress >= 50 ? 'bg-blue-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${Math.min(ind.progress, 100)}%` }}
                  />
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span className="text-xs text-slate-400">
                    阶段进度: {ind.progress}% | 整体: {ind.overallProgress}%
                  </span>
                  <span className="text-xs font-medium text-blue-600">
                    Lv.{ind.level}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 能力等级展示 */}
      <div className="card">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">我的能力等级</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {indicators.map((indicator) => (
            <div key={indicator.id} className="bg-slate-50 rounded-xl p-4">
              <h3 className="text-sm font-medium text-slate-600">{indicator.name}</h3>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                Lv.{indicator.level}
              </p>
              <div className="mt-3">
                <div className="flex justify-between text-xs text-slate-500 mb-1">
                  <span>{indicator.current}</span>
                  <span>{indicator.target}</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2">
                  <div
                    className="bg-blue-500 h-2 rounded-full transition-all"
                    style={{ width: `${Math.min((indicator.current / indicator.target) * 100, 100)}%` }}
                  />
                </div>
                {indicator.unit && (
                  <p className="text-xs text-slate-400 mt-1">{indicator.unit}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 成就展示 */}
      <div className="card">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-slate-900">我的成就</h2>
          <span className="text-sm text-slate-500">
            {unlockedAchievements.length} / {achievements.length} 已解锁
          </span>
        </div>

        {/* 已解锁成就 */}
        {unlockedAchievements.length > 0 && (
          <div className="mb-4">
            <p className="text-sm text-slate-500 mb-2">已解锁</p>
            <div className="flex flex-wrap gap-3">
              {unlockedAchievements.map((ach) => (
                <div
                  key={ach.id}
                  className="flex items-center gap-2 bg-gradient-to-r from-amber-100 to-yellow-100 px-4 py-2 rounded-full"
                  title={ach.description}
                >
                  <span className="text-2xl">{ach.icon}</span>
                  <span className="text-sm font-medium text-slate-700">{ach.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 进行中的成就 */}
        {inProgressAchievements.length > 0 && (
          <div>
            <p className="text-sm text-slate-500 mb-2">进行中</p>
            <div className="space-y-2">
              {inProgressAchievements.slice(0, 3).map((ach) => (
                <div key={ach.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                  <span className="text-2xl opacity-50">{ach.icon}</span>
                  <div className="flex-1">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-slate-700">{ach.name}</span>
                      <span className="text-xs text-slate-500">{ach.progress}%</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-1.5 mt-1">
                      <div
                        className="bg-blue-500 h-1.5 rounded-full"
                        style={{ width: `${ach.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 任务列表 */}
      <div className="card">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">待完成任务</h2>
        {tasks.length === 0 ? (
          <div className="text-center py-8 text-slate-400">
            暂无待完成任务，加油！
          </div>
        ) : (
          <div className="space-y-3">
            {tasks.map((task) => (
              <div key={task.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors">
                <div>
                  <h3 className="text-base font-medium text-slate-900">{task.title}</h3>
                  {task.description && (
                    <p className="text-sm text-slate-500 mt-1">{task.description}</p>
                  )}
                  <div className="flex gap-4 mt-2 text-xs text-slate-400">
                    <span className="px-2 py-0.5 bg-slate-200 rounded-full">{task.type}</span>
                    <span>+{task.reward} 经验值</span>
                    {task.due_date && <span>截止：{task.due_date}</span>}
                  </div>
                </div>
                <button
                  onClick={() => setShowCompleteModal(task.id)}
                  className="btn-success text-sm"
                >
                  完成
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 完成任务确认弹窗 */}
      {showCompleteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-sm w-full mx-4 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">完成任务？</h3>
            <p className="text-slate-600 mb-6">
              确认完成这个任务吗？完成后将获得经验值奖励！
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowCompleteModal(null)}
                className="flex-1 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
              >
                取消
              </button>
              <button
                onClick={() => handleComplete(showCompleteModal)}
                className="btn-success flex-1"
              >
                确认完成
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 成就解锁弹窗 */}
      {showAchievementModal && newAchievement && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-gradient-to-br from-amber-400 to-yellow-500 rounded-2xl p-8 max-w-sm w-full mx-4 shadow-xl text-center">
            <div className="text-6xl mb-4">{newAchievement.icon}</div>
            <h3 className="text-xl font-bold text-white mb-2">恭喜解锁成就！</h3>
            <p className="text-white/90 mb-2">{newAchievement.name}</p>
            <p className="text-white/70 text-sm mb-4">{newAchievement.description}</p>
            {newAchievement.reward > 0 && (
              <p className="text-white font-bold">+{newAchievement.reward} 经验值奖励</p>
            )}
            <button
              onClick={() => {
                setShowAchievementModal(false);
                setNewAchievement(null);
              }}
              className="mt-4 px-6 py-2 bg-white text-amber-600 font-semibold rounded-lg hover:bg-amber-50 transition-colors"
            >
              太棒了！
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ChildDashboard;
