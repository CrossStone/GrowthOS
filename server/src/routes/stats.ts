import { Router, Request, Response } from 'express';
import { db } from '../database.js';

const router = Router();

// 获取进度对比
router.get('/progress', (req: Request, res: Response) => {
  try {
    const { indicatorId } = req.query;

    let query = `
      SELECT ai.id, ai.name, ai.initial, ai.current, ai.target, ai.level, ai.unit,
             ROUND(ai.current * 100.0 / ai.target, 2) as progressPercent
      FROM ability_indicators ai
      WHERE 1=1
    `;

    const params: any[] = [];

    if (indicatorId) {
      query += ' AND ai.id = ?';
      params.push(indicatorId);
    }

    query += ' ORDER BY progressPercent ASC';

    const indicators = db.prepare(query).all(params) as any[];

    res.json(indicators);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get progress' });
  }
});

// 获取成长曲线
router.get('/curve/:indicatorId', (req: Request, res: Response) => {
  try {
    const { indicatorId } = req.params;

    const records = db.prepare(`
      SELECT value, record_date, task_id
      FROM progress_records
      WHERE ability_indicator_id = ?
      ORDER BY record_date ASC
    `).all(indicatorId) as any[];

    const curve = records.map((r: any) => ({
      date: r.record_date,
      value: r.value,
      task_id: r.task_id
    }));

    res.json(curve);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get growth curve' });
  }
});

// 获取差距分析
router.get('/gap', (req: Request, res: Response) => {
  try {
    const { subjectId } = req.query;

    let query = `
      SELECT ai.id, ai.name, ai.initial, ai.current, ai.target, ai.level, ai.unit,
             ai.target - ai.current as gap,
             ROUND(ai.current * 100.0 / ai.target, 2) as progressPercent
      FROM ability_indicators ai
      WHERE 1=1
    `;

    const params: any[] = [];

    if (subjectId) {
      query += ' AND ai.subject_id = ?';
      params.push(subjectId);
    }

    query += ' ORDER BY progressPercent ASC';

    const indicators = db.prepare(query).all(params) as any[];

    res.json(indicators);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get gap analysis' });
  }
});

// 获取能力雷达图数据
router.get('/radar', (req: Request, res: Response) => {
  try {
    const { subjectId } = req.query;

    let query = `
      SELECT ai.name, ai.current, ai.target, ai.level,
             ROUND(ai.current * 100.0 / ai.target, 2) as progressPercent
      FROM ability_indicators ai
      WHERE 1=1
    `;

    const params: any[] = [];

    if (subjectId) {
      query += ' AND ai.subject_id = ?';
      params.push(subjectId);
    }

    query += ' ORDER BY ai.level DESC';

    const indicators = db.prepare(query).all(params) as any[];

    res.json(indicators);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get radar data' });
  }
});

// 获取任务统计
router.get('/tasks', (req: Request, res: Response) => {
  try {
    const { status } = req.query;

    let query = `
      SELECT status, COUNT(*) as count
      FROM tasks
      GROUP BY status
    `;

    const params: any[] = [];

    if (status) {
      query = `SELECT status, COUNT(*) as count FROM tasks WHERE status = ? GROUP BY status`;
      params.push(status);
    }

    const stats = db.prepare(query).all(...params) as any[];

    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get task stats' });
  }
});

// 获取整体概览
router.get('/overview', (req: Request, res: Response) => {
  try {
    const totalIndicators = db.prepare('SELECT COUNT(*) as count FROM ability_indicators').get() as any;
    const avgProgress = db.prepare('SELECT ROUND(AVG(current * 100.0 / target), 2) as avg FROM ability_indicators').get() as any;
    const totalTasks = db.prepare('SELECT COUNT(*) as count FROM tasks').get() as any;
    const completedTasks = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE status = '已完成'").get() as any;

    const overview = {
      totalIndicators: totalIndicators.count,
      avgProgress: avgProgress.avg,
      totalTasks: totalTasks.count,
      completedTasks: completedTasks.count,
      completionRate: totalTasks.count > 0 ? Math.round((completedTasks.count / totalTasks.count) * 100) : 0
    };

    res.json(overview);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get overview' });
  }
});

export default router;
