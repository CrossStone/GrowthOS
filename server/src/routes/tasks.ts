import { Router, Request, Response } from 'express';
import { db } from '../database.js';

const router = Router();

// 获取所有任务（可按状态过滤）
router.get('/', (req: Request, res: Response) => {
  try {
    const { status } = req.query;

    let query = `
      SELECT t.*, s.name as subject_name, ai.name as indicator_name
      FROM tasks t
      LEFT JOIN subjects s ON t.subject_id = s.id
      LEFT JOIN ability_indicators ai ON t.ability_indicator_id = ai.id
    `;

    const params: any[] = [];

    if (status) {
      query += ' WHERE t.status = ?';
      params.push(status);
    }

    query += ' ORDER BY t.created_at DESC';

    const tasks = db.prepare(query).all(params) as any[];
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get tasks' });
  }
});

// 创建任务
router.post('/', (req: Request, res: Response) => {
  try {
    const { title, description, subject_id, ability_indicator_id, reward, type, frequency, status, due_date } = req.body;

    const id = `task_${Date.now()}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO tasks (id, title, description, subject_id, ability_indicator_id, reward, type, frequency, status, due_date, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, title, description, subject_id, ability_indicator_id, reward, type, frequency, status, due_date, now, now);

    const task = db.prepare(`
      SELECT t.*, s.name as subject_name, ai.name as indicator_name
      FROM tasks t
      LEFT JOIN subjects s ON t.subject_id = s.id
      LEFT JOIN ability_indicators ai ON t.ability_indicator_id = ai.id
      WHERE t.id = ?
    `).get(id) as any;

    res.status(201).json(task);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create task' });
  }
});

// 更新任务
router.put('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, description, reward, type, frequency, status, due_date } = req.body;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE tasks
      SET title = ?, description = ?, reward = ?, type = ?, frequency = ?, status = ?, due_date = ?, updated_at = ?
      WHERE id = ?
    `).run(title, description, reward, type, frequency, status, due_date, now, id);

    const task = db.prepare(`
      SELECT t.*, s.name as subject_name, ai.name as indicator_name
      FROM tasks t
      LEFT JOIN subjects s ON t.subject_id = s.id
      LEFT JOIN ability_indicators ai ON t.ability_indicator_id = ai.id
      WHERE t.id = ?
    `).get(id) as any;

    res.json(task);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update task' });
  }
});

// 删除任务
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // 先删除关联的进度记录
    db.prepare('DELETE FROM progress_records WHERE task_id = ?').run(id);

    // 再删除任务
    db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete task' });
  }
});

// 完成任务
router.post('/:id/complete', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const now = new Date().toISOString();
    const today = now.split('T')[0];

    // 获取任务信息
    const task = db.prepare(`
      SELECT t.*, ai.name as indicator_name, ai.subject_id, ai.initial, ai.target, ai.unit
      FROM tasks t
      LEFT JOIN ability_indicators ai ON t.ability_indicator_id = ai.id
      WHERE t.id = ?
    `).get(id) as any;

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // 更新任务状态
    db.prepare(`
      UPDATE tasks
      SET status = '已完成', completed_at = ?, updated_at = ?
      WHERE id = ?
    `).run(now, now, id);

    // 更新连续任务记录
    const todayRecord = db.prepare('SELECT * FROM streak_records WHERE date = ?').get(today) as any;
    if (todayRecord) {
      db.prepare('UPDATE streak_records SET task_count = task_count + 1 WHERE date = ?').run(today);
    } else {
      const streakId = `streak_${Date.now()}`;
      db.prepare('INSERT INTO streak_records (id, date, task_count, created_at) VALUES (?, ?, 1, ?)').run(streakId, today, now);
    }

    // 检查并解锁成就
    const newAchievements = checkAndUnlockAchievements();

    let experience = 0;
    let updatedIndicator = null;

    // 如果有能力指标，更新其当前值并记录进度
    if (task.ability_indicator_id) {
      // 计算经验值奖励
      const baseReward = task.reward;
      const indicator = db.prepare('SELECT * FROM ability_indicators WHERE id = ?').get(task.ability_indicator_id) as any;
      const ratio = indicator.target / (indicator.initial || 1);
      experience = Math.floor(baseReward * Math.min(ratio, 2));

      // 更新能力指标当前值
      const newCurrent = Math.min(indicator.current + experience, indicator.target);

      // 计算新等级
      const newRatio = newCurrent / indicator.target;
      let newLevel = 1;
      if (newRatio >= 1) newLevel = 10;
      else if (newRatio >= 0.9) newLevel = 9;
      else if (newRatio >= 0.8) newLevel = 8;
      else if (newRatio >= 0.7) newLevel = 7;
      else if (newRatio >= 0.6) newLevel = 6;
      else if (newRatio >= 0.5) newLevel = 5;
      else if (newRatio >= 0.4) newLevel = 4;
      else if (newRatio >= 0.3) newLevel = 3;
      else if (newRatio >= 0.2) newLevel = 2;

      db.prepare(`
        UPDATE ability_indicators
        SET current = ?, level = ?, updated_at = ?
        WHERE id = ?
      `).run(newCurrent, newLevel, now, task.ability_indicator_id);

      // 记录进度
      const recordId = `record_${Date.now()}`;
      db.prepare(`
        INSERT INTO progress_records (id, ability_indicator_id, value, record_date, task_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(recordId, task.ability_indicator_id, newCurrent, now, id, now);

      updatedIndicator = db.prepare('SELECT * FROM ability_indicators WHERE id = ?').get(task.ability_indicator_id) as any;
    }

    // 构建返回消息
    let message = '任务已完成！';
    if (experience > 0) {
      message = `任务完成！获得 ${experience} 经验值！`;
      if (updatedIndicator) {
        message += ` 当前等级：Lv.${updatedIndicator.level}`;
      }
    }

    if (newAchievements.length > 0) {
      message += ` 🎉 解锁成就：${newAchievements.map(a => a.name).join('、')}`;
    }

    res.json({
      task,
      updatedIndicator,
      experience,
      newAchievements,
      message
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to complete task' });
  }
});

// 检查并解锁成就
function checkAndUnlockAchievements() {
  const now = new Date().toISOString();
  const newlyUnlocked: any[] = [];

  // 获取统计数据
  const taskStats = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE status = '已完成'").get() as { count: number };
  const levelStats = db.prepare('SELECT MAX(level) as max_level FROM ability_indicators').get() as { max_level: number };
  const subjectStats = db.prepare('SELECT COUNT(DISTINCT subject_id) as count FROM ability_indicators').get() as { count: number };

  // 计算连续天数
  const streakRecords = db.prepare(`
    SELECT date FROM streak_records WHERE task_count > 0 ORDER BY date DESC
  `).all() as { date: string }[];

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

  const stats = {
    total_tasks: taskStats.count,
    max_level: levelStats.max_level || 0,
    streak_days: streakDays,
    subject_count: subjectStats.count,
  };

  // 获取所有成就
  const achievements = db.prepare('SELECT * FROM achievements').all() as any[];
  const userAchievements = db.prepare('SELECT * FROM user_achievements').all() as any[];
  const unlockedIds = new Set(userAchievements.map(ua => ua.achievement_id));

  for (const ach of achievements) {
    if (unlockedIds.has(ach.id)) continue;

    const current = stats[ach.condition_field as keyof typeof stats] || 0;
    if (current >= ach.condition_value) {
      const uid = `ua_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      db.prepare(`
        INSERT INTO user_achievements (id, achievement_id, unlocked_at, created_at)
        VALUES (?, ?, ?, ?)
      `).run(uid, ach.id, now, now);
      newlyUnlocked.push(ach);
    }
  }

  return newlyUnlocked;
}

export default router;
