import { Router, Request, Response } from 'express';
import { db } from '../database.js';

const router = Router();

// 获取配置
router.get('/', (req: Request, res: Response) => {
  try {
    const config = db.prepare('SELECT * FROM user_configs WHERE id = ?').get('default') as any;
    res.json(config);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get config' });
  }
});

// 更新配置
router.put('/', (req: Request, res: Response) => {
  try {
    const { role, child_name, current_grade, academic_year, preferences } = req.body;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE user_configs
      SET role = ?, child_name = ?, current_grade = ?, academic_year = ?, preferences = ?, updated_at = ?
      WHERE id = 'default'
    `).run(role, child_name, current_grade, academic_year, JSON.stringify(preferences), now);

    const config = db.prepare('SELECT * FROM user_configs WHERE id = ?').get('default') as any;
    res.json(config);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update config' });
  }
});

export default router;
