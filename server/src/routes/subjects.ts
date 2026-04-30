import { Router, Request, Response } from 'express';
import { db } from '../database.js';

const router = Router();

// 获取所有科目（树形结构）
router.get('/', (req: Request, res: Response) => {
  try {
    const subjects = db.prepare(`
      SELECT * FROM subjects
      ORDER BY created_at ASC
    `).all() as any[];

    // 构建树形结构
    const buildTree = (parentId: string | null) => {
      return subjects
        .filter(s => s.parent_id === parentId)
        .map(s => ({
          ...s,
          children: buildTree(s.id)
        }));
    };

    const tree = buildTree(null);
    res.json(tree);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get subjects' });
  }
});

// 创建科目
router.post('/', (req: Request, res: Response) => {
  try {
    const { name, category, parent_id } = req.body;

    const id = `sub_${Date.now()}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO subjects (id, name, category, parent_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, name, category, parent_id, now, now);

    const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(id) as any;
    res.status(201).json(subject);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create subject' });
  }
});

// 更新科目
router.put('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, category } = req.body;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE subjects
      SET name = ?, category = ?, updated_at = ?
      WHERE id = ?
    `).run(name, category, now, id);

    const subject = db.prepare('SELECT * FROM subjects WHERE id = ?').get(id) as any;
    res.json(subject);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update subject' });
  }
});

// 删除科目
router.delete('/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // 先删除所有子科目
    const children = db.prepare('SELECT id FROM subjects WHERE parent_id = ?').all(id) as any[];
    for (const child of children) {
      db.prepare('DELETE FROM subjects WHERE id = ?').run(child.id);
    }

    // 删除该科目（同时会级联删除关联的能力指标和任务）
    db.prepare('DELETE FROM subjects WHERE id = ?').run(id);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete subject' });
  }
});

export default router;
