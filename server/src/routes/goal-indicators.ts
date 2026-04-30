import { Router, Request, Response } from 'express';
import { db } from '../database.js';

const router = Router();

// 获取所有目标-指标关联（支持按目标ID过滤）
router.get('/', (req: Request, res: Response) => {
  try {
    const { goal_id } = req.query;

    let query = `
      SELECT gi.*,
             g.name as goal_name, g.type as goal_type, g.grade as goal_grade, g.semester as goal_semester,
             ai.name as indicator_name, ai.subject_id, ai.current, ai.target, ai.level, ai.unit,
             s.name as subject_name
      FROM goal_indicators gi
      JOIN goals g ON gi.goal_id = g.id
      JOIN ability_indicators ai ON gi.indicator_id = ai.id
      JOIN subjects s ON ai.subject_id = s.id
    `;

    const params: any[] = [];
    if (goal_id) {
      query += ' WHERE gi.goal_id = ?';
      params.push(goal_id);
    }

    query += ' ORDER BY g.created_at, s.name, ai.name';

    const rows = db.prepare(query).all(params) as any[];

    // 转换为矩阵格式
    const matrix = rows.map(row => ({
      id: row.id,
      goalId: row.goal_id,
      goalName: row.goal_name,
      goalType: row.goal_type,
      goalGrade: row.goal_grade,
      goalSemester: row.goal_semester,
      indicatorId: row.indicator_id,
      indicatorName: row.indicator_name,
      subjectId: row.subject_id,
      subjectName: row.subject_name,
      current: row.current,
      target: row.target,
      level: row.level,
      unit: row.unit,
      stageTarget: row.stage_target,
      progress: row.stage_target > 0 ? Math.round((row.current / row.stage_target) * 100) : 0,
    }));

    res.json(matrix);
  } catch (error) {
    console.error('Failed to get goal indicators:', error);
    res.status(500).json({ error: 'Failed to get goal indicators' });
  }
});

// 获取目标-指标矩阵视图
router.get('/matrix', (req: Request, res: Response) => {
  try {
    const { root_goal_id } = req.query;

    // 先取所有指标（很小，很快）
    const indicators = db.prepare(`
      SELECT ai.*, s.name as subject_name
      FROM ability_indicators ai
      JOIN subjects s ON ai.subject_id = s.id
      ORDER BY ai.subject_id, ai.name
    `).all() as any[];

    // 构建目标ID列表（无filter时取全部，有filter时取子集）
    let goals: any[];
    if (root_goal_id) {
      goals = db.prepare(`
        SELECT * FROM goals WHERE id = ? OR parent_id = ? ORDER BY created_at
      `).all([root_goal_id, root_goal_id]) as any[];
    } else {
      goals = db.prepare('SELECT * FROM goals ORDER BY created_at').all() as any[];
    }
    const goalIds = goals.map(g => g.id);

    // 获取该目标集合对应的 goal_indicators（很少量的行）
    const assocRows = goalIds.length > 0
      ? db.prepare(`SELECT * FROM goal_indicators WHERE goal_id IN (${goalIds.map(() => '?').join(',')})`).all(goalIds) as any[]
      : [];
    const assocMap = new Map<string, number>();
    for (const r of assocRows) assocMap.set(`${r.goal_id}::${r.indicator_id}`, r.stage_target);

    // 构建科目分组
    const subjectGroups: Record<string, any[]> = {};
    const subjectOrder: string[] = [];
    for (const ind of indicators) {
      const gname = ind.subject_name || '其他';
      if (!subjectGroups[gname]) {
        subjectGroups[gname] = [];
        subjectOrder.push(gname);
      }
      subjectGroups[gname].push({
        id: ind.id,
        name: ind.name,
        subjectId: ind.subject_id,
        subjectName: ind.subject_name,
        current: ind.current,
        target: ind.target,
        level: ind.level,
        unit: ind.unit,
        progress: ind.target > 0 ? Math.round((ind.current / ind.target) * 100) : 0,
      });
    }

    // 构建矩阵
    const matrix = goals.map(goal => {
      const row: any = {
        goalId: goal.id,
        goalName: goal.name,
        goalType: goal.type,
        goalGrade: goal.grade,
        goalSemester: goal.semester,
        parentId: goal.parent_id,
        targetDate: goal.target_date,
        indicators: {} as Record<string, any>,
      };
      for (const ind of indicators) {
        const st = assocMap.get(`${goal.id}::${ind.id}`);
        if (st !== undefined) {
          row.indicators[ind.id] = {
            hasTarget: true,
            stageTarget: st,
            current: ind.current,
            target: ind.target,
            level: ind.level,
            progress: Math.min(Math.round((ind.current / st) * 100), 200),
          };
        } else {
          row.indicators[ind.id] = {
            hasTarget: false,
            stageTarget: null,
            current: ind.current,
            target: ind.target,
            level: ind.level,
            progress: 0,
          };
        }
      }
      return row;
    });

    res.json({
      goals: matrix,
      indicators: indicators.map(ind => ({
        id: ind.id,
        name: ind.name,
        subjectId: ind.subject_id,
        subjectName: ind.subject_name,
        current: ind.current,
        target: ind.target,
        level: ind.level,
        unit: ind.unit,
      })),
      subjectGroups,
      subjectOrder,
    });
  } catch (error) {
    console.error('Failed to get matrix:', error);
    res.status(500).json({ error: 'Failed to get matrix' });
  }
});

// 创建或更新目标-指标关联
router.post('/', (req: Request, res: Response) => {
  try {
    const { goal_id, indicator_id, stage_target } = req.body;

    if (!goal_id || !indicator_id) {
      return res.status(400).json({ error: 'goal_id and indicator_id are required' });
    }

    const id = `${goal_id}_${indicator_id}`;
    const now = new Date().toISOString();

    // 检查是否已存在
    const existing = db.prepare('SELECT * FROM goal_indicators WHERE id = ?').get(id);

    if (existing) {
      // 更新
      db.prepare(`
        UPDATE goal_indicators SET stage_target = ?, updated_at = ? WHERE id = ?
      `).run(stage_target, now, id);
    } else {
      // 创建
      db.prepare(`
        INSERT INTO goal_indicators (id, goal_id, indicator_id, stage_target, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(id, goal_id, indicator_id, stage_target, now, now);
    }

    const result = db.prepare(`
      SELECT gi.*, g.name as goal_name, ai.name as indicator_name
      FROM goal_indicators gi
      JOIN goals g ON gi.goal_id = g.id
      JOIN ability_indicators ai ON gi.indicator_id = ai.id
      WHERE gi.id = ?
    `).get(id);

    res.json(result);
  } catch (error) {
    console.error('Failed to create/update goal indicator:', error);
    res.status(500).json({ error: 'Failed to create/update goal indicator' });
  }
});

// 批量设置目标的指标
router.post('/batch', (req: Request, res: Response) => {
  try {
    const { goal_id, targets } = req.body; // targets: [{indicator_id, stage_target}, ...]

    if (!goal_id || !targets || !Array.isArray(targets)) {
      return res.status(400).json({ error: 'goal_id and targets array are required' });
    }

    const now = new Date().toISOString();
    const results: any[] = [];

    for (const t of targets) {
      const id = `${goal_id}_${t.indicator_id}`;
      const existing = db.prepare('SELECT * FROM goal_indicators WHERE id = ?').get(id);

      if (existing) {
        db.prepare('UPDATE goal_indicators SET stage_target = ?, updated_at = ? WHERE id = ?')
          .run(t.stage_target, now, id);
      } else {
        db.prepare(`
          INSERT INTO goal_indicators (id, goal_id, indicator_id, stage_target, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(id, goal_id, t.indicator_id, t.stage_target, now, now);
      }

      results.push({ indicator_id: t.indicator_id, stage_target: t.stage_target });
    }

    res.json({ goal_id, targets: results });
  } catch (error) {
    console.error('Failed to batch update goal indicators:', error);
    res.status(500).json({ error: 'Failed to batch update goal indicators' });
  }
});

// 删除目标-指标关联
router.delete('/:goalId/:indicatorId', (req: Request, res: Response) => {
  try {
    const { goalId, indicatorId } = req.params;
    const id = `${goalId}_${indicatorId}`;

    db.prepare('DELETE FROM goal_indicators WHERE id = ?').run(id);
    res.status(204).send();
  } catch (error) {
    console.error('Failed to delete goal indicator:', error);
    res.status(500).json({ error: 'Failed to delete goal indicator' });
  }
});

// 获取当前阶段目标进度
router.get('/current-stage', (req: Request, res: Response) => {
  try {
    // 找到最近的学段/年级目标（学业目标优先）
    const currentGoal = db.prepare(`
      SELECT * FROM goals
      WHERE type IN ('学段', '年级', '学期')
      ORDER BY created_at DESC
      LIMIT 1
    `).get() as any;

    let effectiveGoal = currentGoal;

    if (!effectiveGoal) {
      // fallback to lifetime goal
      effectiveGoal = db.prepare(`
        SELECT * FROM goals
        WHERE type = '工作目标'
        ORDER BY created_at ASC
        LIMIT 1
      `).get() as any;
    }

    if (!effectiveGoal) {
      return res.json({ goal: null, indicators: [], overallProgress: 0 });
    }

    // 获取该目标的所有指标
    const associations = db.prepare(`
      SELECT gi.*, ai.name, ai.current, ai.target, ai.level, ai.unit, ai.subject_id,
             s.name as subject_name
      FROM goal_indicators gi
      JOIN ability_indicators ai ON gi.indicator_id = ai.id
      JOIN subjects s ON ai.subject_id = s.id
      WHERE gi.goal_id = ?
    `).all(effectiveGoal.id) as any[];

    const indicators = associations.map(a => {
      // 对于时间类指标（秒，越小越好），current/stage_target可能>1，需要cap
      const unit = a.unit || '';
      const isTimeUnit = unit.includes('秒');
      const progress = a.stage_target > 0
        ? isTimeUnit
          ? Math.min(Math.round((a.stage_target / a.current) * 100), 200)
          : Math.round((a.current / a.stage_target) * 100)
        : 0;
      return {
        id: a.indicator_id,
        name: a.name,
        subjectName: a.subject_name,
        current: a.current,
        target: a.target,
        stageTarget: a.stage_target,
        level: a.level,
        unit: a.unit,
        progress,
        overallProgress: a.target > 0 ? Math.round((a.current / a.target) * 100) : 0,
      };
    });

    const overallProgress = indicators.length > 0
      ? Math.round(indicators.reduce((sum, i) => sum + i.progress, 0) / indicators.length)
      : 0;

    res.json({
      goal: {
        id: effectiveGoal.id,
        name: effectiveGoal.name,
        type: effectiveGoal.type,
        grade: effectiveGoal.grade,
        semester: effectiveGoal.semester,
        targetDate: effectiveGoal.target_date,
      },
      indicators,
      overallProgress,
    });
  } catch (error) {
    console.error('Failed to get current stage:', error);
    res.status(500).json({ error: 'Failed to get current stage' });
  }
});

export default router;
