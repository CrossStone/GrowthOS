import { Router, Request, Response } from 'express';
import { db } from '../database.js';

const router = Router();

// 获取所有能力指标（可按科目过滤）
router.get('/', (req: Request, res: Response) => {
  try {
    const { subjectId } = req.query;

    let query = `
      SELECT ai.*, s.name as subject_name, s.category as subject_category
      FROM ability_indicators ai
      LEFT JOIN subjects s ON ai.subject_id = s.id
    `;
    const params: any[] = [];

    if (subjectId) {
      query += ' WHERE ai.subject_id = ?';
      params.push(subjectId);
    }

    query += ' ORDER BY s.name, ai.name';

    const indicators = db.prepare(query).all(params) as any[];

    res.json(indicators);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get ability indicators' });
  }
});

// 创建能力指标
router.post('/', (req: Request, res: Response) => {
  try {
    const { subject_id, name, initial, current, target, level, unit, description } = req.body;

    const id = `ind_${Date.now()}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO ability_indicators (id, subject_id, name, initial, current, target, level, unit, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, subject_id, name, initial, current, target, level, unit, description, now, now);

    const indicator = db.prepare('SELECT * FROM ability_indicators WHERE id = ?').get(id) as any;
    res.status(201).json(indicator);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create ability indicator' });
  }
});

// 更新能力指标
router.put('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, initial, current, target, level, unit, description } = req.body;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE ability_indicators
      SET name = ?, initial = ?, current = ?, target = ?, level = ?, unit = ?, description = ?, updated_at = ?
      WHERE id = ?
    `).run(name, initial, current, target, level, unit, description, now, id);

    const indicator = db.prepare('SELECT * FROM ability_indicators WHERE id = ?').get(id) as any;
    res.json(indicator);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update ability indicator' });
  }
});

// 删除能力指标
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // 先删除关联的进度记录
    db.prepare('DELETE FROM progress_records WHERE ability_indicator_id = ?').run(id);

    // 再删除指标
    db.prepare('DELETE FROM ability_indicators WHERE id = ?').run(id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete ability indicator' });
  }
});

// 更新能力指标的当前值
router.patch('/:id/update-value', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { current, target } = req.body;

    // 计算等级
    const ratio = current / target;
    let level = 1;
    if (ratio >= 1) level = 10;
    else if (ratio >= 0.9) level = 9;
    else if (ratio >= 0.8) level = 8;
    else if (ratio >= 0.7) level = 7;
    else if (ratio >= 0.6) level = 6;
    else if (ratio >= 0.5) level = 5;
    else if (ratio >= 0.4) level = 4;
    else if (ratio >= 0.3) level = 3;
    else if (ratio >= 0.2) level = 2;

    const now = new Date().toISOString();

    db.prepare(`
      UPDATE ability_indicators
      SET current = ?, target = ?, level = ?, updated_at = ?
      WHERE id = ?
    `).run(current, target, level, now, id);

    const indicator = db.prepare('SELECT * FROM ability_indicators WHERE id = ?').get(id) as any;
    res.json(indicator);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update value' });
  }
});

export default router;
