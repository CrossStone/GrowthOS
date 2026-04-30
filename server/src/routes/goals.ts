import { Router, Request, Response } from 'express';
import { db } from '../database.js';

const router = Router();

// 获取所有目标（树形结构）
router.get('/', (req: Request, res: Response) => {
  try {
    const goals = db.prepare(`
      SELECT * FROM goals
      ORDER BY created_at ASC
    `).all() as any[];

    // 构建树形结构
    const buildTree = (parentId: string | null) => {
      return goals
        .filter(g => g.parent_id === parentId)
        .map(g => ({
          ...g,
          children: buildTree(g.id)
        }));
    };

    const tree = buildTree(null);
    res.json(tree);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get goals' });
  }
});

// 创建目标
router.post('/', (req: Request, res: Response) => {
  try {
    const { name, type, grade, semester, period, target_date, parent_id } = req.body;

    const id = `goal_${Date.now()}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO goals (id, name, type, grade, semester, period, target_date, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, type, grade, semester, period, target_date, parent_id, now, now);

    const goal = db.prepare('SELECT * FROM goals WHERE id = ?').get(id) as any;
    res.status(201).json(goal);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create goal' });
  }
});

// 更新目标
router.put('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, type, grade, semester, period, target_date } = req.body;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE goals
      SET name = ?, type = ?, grade = ?, semester = ?, period = ?, target_date = ?, updated_at = ?
      WHERE id = ?
    `).run(name, type, grade, semester, period, target_date, now, id);

    const goal = db.prepare('SELECT * FROM goals WHERE id = ?').get(id) as any;
    res.json(goal);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update goal' });
  }
});

// 删除目标
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // 先删除所有子目标
    const children = db.prepare('SELECT id FROM goals WHERE parent_id = ?').all(id) as any[];
    for (const child of children) {
      db.prepare('DELETE FROM goals WHERE id = ?').run(child.id);
    }

    // 删除该目标
    db.prepare('DELETE FROM goals WHERE id = ?').run(id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete goal' });
  }
});

export default router;
