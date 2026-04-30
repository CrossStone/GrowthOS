import { Router, Request, Response } from 'express';
import { db } from '../database.js';

const router = Router();

// 获取所有成就
router.get('/', (req: Request, res: Response) => {
  try {
    // 获取所有成就定义
    const achievements = db.prepare('SELECT * FROM achievements ORDER BY condition_value ASC').all() as any[];

    // 获取用户已解锁的成就
    const userAchievements = db.prepare('SELECT * FROM user_achievements').all() as any[];
    const unlockedIds = new Set(userAchievements.map(ua => ua.achievement_id));

    // 获取用户统计数据
    const stats = getUserStats();

    // 构建返回数据
    const result = achievements.map(ach => {
      const userAch = userAchievements.find(ua => ua.achievement_id === ach.id);
      const progress = calculateProgress(ach, stats);

      return {
        ...ach,
        unlocked: unlockedIds.has(ach.id),
        unlocked_at: userAch?.unlocked_at || null,
        progress,
        isComplete: progress >= 100,
      };
    });

    res.json({
      achievements: result,
      unlockedCount: result.filter(a => a.unlocked).length,
      totalCount: result.length,
      stats,
    });
  } catch (error) {
    console.error('Failed to get achievements:', error);
    res.status(500).json({ error: 'Failed to get achievements' });
  }
});

// 解锁成就
router.post('/unlock', (req: Request, res: Response) => {
  try {
    const { achievement_id } = req.body;

    // 检查是否已解锁
    const existing = db.prepare('SELECT * FROM user_achievements WHERE achievement_id = ?').get(achievement_id);
    if (existing) {
      return res.status(400).json({ error: 'Achievement already unlocked' });
    }

    // 获取成就信息
    const achievement = db.prepare('SELECT * FROM achievements WHERE id = ?').get(achievement_id) as any;
    if (!achievement) {
      return res.status(404).json({ error: 'Achievement not found' });
    }

    const id = `ua_${Date.now()}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO user_achievements (id, achievement_id, unlocked_at, created_at)
      VALUES (?, ?, ?, ?)
    `).run(id, achievement_id, now, now);

    res.json({
      success: true,
      achievement,
      message: `恭喜解锁成就：${achievement.name}！获得 ${achievement.reward} 经验值奖励！`,
    });
  } catch (error) {
    console.error('Failed to unlock achievement:', error);
    res.status(500).json({ error: 'Failed to unlock achievement' });
  }
});

// 获取用户统计数据
function getUserStats() {
  // 完成任务总数
  const taskStats = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE status = '已完成'").get() as { count: number };

  // 最高等级
  const levelStats = db.prepare('SELECT MAX(level) as max_level FROM ability_indicators').get() as { max_level: number };

  // 连续任务天数
  const streakStats = db.prepare(`
    SELECT COUNT(*) as streak_days FROM (
      SELECT date FROM streak_records WHERE task_count > 0 ORDER BY date DESC
    ) WHERE date >= date('now', '-' || (
      SELECT COUNT(*) FROM (
        SELECT date, julianday('now') - julianday(date) as diff
        FROM streak_records
        WHERE task_count > 0
        ORDER BY date DESC
      ) WHERE diff <= 1
    ) || ' days')
  `).get() as { streak_days: number };

  // 计算实际连续天数
  const streakRecords = db.prepare(`
    SELECT date FROM streak_records WHERE task_count > 0 ORDER BY date DESC
  `).all() as { date: string }[];

  let actualStreak = 0;
  const today = new Date().toISOString().split('T')[0];

  for (let i = 0; i < streakRecords.length; i++) {
    const recordDate = streakRecords[i].date.split('T')[0];
    const expectedDate = new Date();
    expectedDate.setDate(expectedDate.getDate() - i);
    const expectedDateStr = expectedDate.toISOString().split('T')[0];

    if (recordDate === expectedDateStr || (i === 0 && recordDate === today)) {
      actualStreak++;
    } else {
      break;
    }
  }

  // 科目数量
  const subjectStats = db.prepare(`
    SELECT COUNT(DISTINCT subject_id) as count FROM ability_indicators
  `).get() as { count: number };

  return {
    total_tasks: taskStats.count,
    max_level: levelStats.max_level || 0,
    streak_days: actualStreak,
    subject_count: subjectStats.count,
  };
}

// 计算进度
function calculateProgress(achievement: any, stats: ReturnType<typeof getUserStats>) {
  const field = achievement.condition_field;
  const target = achievement.condition_value;
  const current = stats[field as keyof typeof stats] || 0;

  if (current >= target) return 100;
  return Math.round((current / target) * 100);
}

// 检查并自动解锁成就
router.post('/check', (req: Request, res: Response) => {
  try {
    const stats = getUserStats();
    const achievements = db.prepare('SELECT * FROM achievements').all() as any[];
    const userAchievements = db.prepare('SELECT * FROM user_achievements').all() as any[];
    const unlockedIds = new Set(userAchievements.map(ua => ua.achievement_id));

    const newlyUnlocked: any[] = [];

    for (const ach of achievements) {
      if (unlockedIds.has(ach.id)) continue;

      const current = stats[ach.condition_field as keyof typeof stats] || 0;
      if (current >= ach.condition_value) {
        const id = `ua_${Date.now()}`;
        const now = new Date().toISOString();

        db.prepare(`
          INSERT INTO user_achievements (id, achievement_id, unlocked_at, created_at)
          VALUES (?, ?, ?, ?)
        `).run(id, ach.id, now, now);

        newlyUnlocked.push(ach);
      }
    }

    res.json({
      success: true,
      newlyUnlocked,
      stats,
    });
  } catch (error) {
    console.error('Failed to check achievements:', error);
    res.status(500).json({ error: 'Failed to check achievements' });
  }
});

// 获取连续任务状态
router.get('/streak', (req: Request, res: Response) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    // 获取今天的记录
    let todayRecord = db.prepare('SELECT * FROM streak_records WHERE date = ?').get(today) as any;

    // 如果今天没有记录，创建一条
    if (!todayRecord) {
      const id = `streak_${Date.now()}`;
      const now = new Date().toISOString();
      db.prepare('INSERT INTO streak_records (id, date, task_count, created_at) VALUES (?, ?, 0, ?)').run(id, today, now);
      todayRecord = { date: today, task_count: 0 };
    }

    // 计算连续天数
    const streakRecords = db.prepare(`
      SELECT date, task_count FROM streak_records WHERE task_count > 0 ORDER BY date DESC
    `).all() as { date: string; task_count: number }[];

    let streakDays = 0;
    for (let i = 0; i < streakRecords.length; i++) {
      const recordDate = streakRecords[i].date.split('T')[0];
      const expectedDate = new Date();
      expectedDate.setDate(expectedDate.getDate() - i);
      const expectedDateStr = expectedDate.toISOString().split('T')[0];

      if (recordDate === expectedDateStr) {
        streakDays++;
      } else {
        break;
      }
    }

    res.json({
      todayTaskCount: todayRecord.task_count,
      streakDays,
      todayCompleted: todayRecord.task_count > 0,
    });
  } catch (error) {
    console.error('Failed to get streak:', error);
    res.status(500).json({ error: 'Failed to get streak' });
  }
});

// 更新连续任务记录
router.post('/streak/update', (req: Request, res: Response) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    // 增加今天的任务计数
    db.prepare(`
      UPDATE streak_records SET task_count = task_count + 1 WHERE date = ?
    `).run(today);

    // 如果今天没有记录，先创建
    const todayRecord = db.prepare('SELECT * FROM streak_records WHERE date = ?').get(today);
    if (!todayRecord) {
      const id = `streak_${Date.now()}`;
      const now = new Date().toISOString();
      db.prepare('INSERT INTO streak_records (id, date, task_count, created_at) VALUES (?, ?, 1, ?)').run(id, today, now);
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Failed to update streak:', error);
    res.status(500).json({ error: 'Failed to update streak' });
  }
});

// 获取激励信息
router.get('/motivation', (req: Request, res: Response) => {
  try {
    const stats = getUserStats();
    const achievements = db.prepare('SELECT * FROM achievements ORDER BY condition_value ASC').all() as any[];
    const userAchievements = db.prepare('SELECT * FROM user_achievements').all() as any[];
    const unlockedIds = new Set(userAchievements.map(ua => ua.achievement_id));

    // 获取称号
    const titles = [
      { minTasks: 0, title: '成长中的小苗' },
      { minTasks: 10, title: '努力的小蜜蜂' },
      { minTasks: 30, title: '学习小标兵' },
      { minTasks: 50, title: '自律小达人' },
      { minTasks: 100, title: '成长小明星' },
    ];

    let currentTitle = titles[0].title;
    for (const t of titles) {
      if (stats.total_tasks >= t.minTasks) {
        currentTitle = t.title;
      }
    }

    // 计算总奖励
    const totalRewards = userAchievements.reduce((sum: number, ua: any) => {
      const ach = achievements.find((a: any) => a.id === ua.achievement_id);
      return sum + (ach?.reward || 0);
    }, 0);

    res.json({
      stats,
      title: currentTitle,
      totalRewards,
      unlockedCount: unlockedIds.size,
      totalAchievements: achievements.length,
    });
  } catch (error) {
    console.error('Failed to get motivation:', error);
    res.status(500).json({ error: 'Failed to get motivation' });
  }
});

export default router;
